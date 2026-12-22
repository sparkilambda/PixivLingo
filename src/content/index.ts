import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { computeFlags } from '../lib/moderation';
import {
  requestRegions,
  requestTranslations,
  sendDeleteCandidate,
  sendDeleteRegion,
  sendRate,
  sendRestrictUser,
  sendSubmit,
} from '../lib/messages';
import { PROVIDER_SOURCE } from '../lib/build-flags';
import type { Viewer } from '../lib/permissions';
import {
  getLanguages,
  getMode,
  getSession,
  languagesItem,
  modeItem,
  parseMode,
  sessionItem,
  type LanguageCode,
  type Mode,
  type VoteValue,
} from '../lib/storage';
import type {
  ModerationErrorCode,
  RateErrorCode,
  RestrictionKind,
  Role,
  SubmitErrorCode,
  TextRegion,
  TranslationCandidate,
  TranslationDraft,
} from '../lib/types';
import { startPageDetector } from './detector';
import { layoutRegions } from './geometry';
import { applyDetectionMarkers, clearDetectionMarkers } from './markers';
import { applyMode, MODE_ATTRIBUTE } from './mode';
import { mountOverlay, type OverlayHandle } from './overlay/mount';
import type { DrawnRegion } from './overlay/DrawLayer';
import type { OverlayDraft } from './overlay/Overlay';
import type { PanelMessage } from './overlay/TranslationPanel';
import type { SubmitFormValues } from './overlay/SubmitForm';
import { trackImages, type TrackedImage } from './tracker';
import {
  applyVoteCounts,
  isCurrentVote,
  nextVoteSeq,
  restorePendingVote,
  votesFromCandidates,
  withoutPendingVote,
} from './votes';

function submitErrorMessage(code: SubmitErrorCode, until?: string): string {
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to submit.';
  }
  if (code === 'invalid') {
    return 'The submission is invalid.';
  }
  if (code === 'forbidden') {
    return 'You cannot do that.';
  }
  if (code === 'restricted') {
    if (until === 'permanent') {
      return 'Your account can no longer submit translations.';
    }
    if (until) {
      const date = new Date(until);
      const when = Number.isNaN(date.getTime()) ? until : date.toLocaleString();
      return `You can submit again after ${when}.`;
    }
  }
  return 'Could not submit. Try again.';
}

function moderationErrorMessage(code: ModerationErrorCode): string {
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to do that.';
  }
  if (code === 'forbidden' || code === 'unsupported') {
    return 'You cannot do that.';
  }
  if (code === 'has_translations') {
    return 'Delete the translations on this region first.';
  }
  return 'Could not complete that action. Try again.';
}

function rateErrorMessage(code: RateErrorCode): string {
  if (code === 'unauthorized') {
    return 'Sign in from the popup to vote.';
  }
  if (code === 'own_candidate') {
    return 'You cannot vote on your own translation.';
  }
  if (code === 'rate_limited') {
    return 'You have voted too many times. Try again later.';
  }
  return 'Could not save the vote. Try again.';
}

export async function startContent(ctx: ContentScriptContext): Promise<void> {
  const root = document.documentElement;
  let stopDetector: (() => void) | undefined;
  let stopTracker: (() => void) | undefined;
  let overlay: OverlayHandle | undefined;
  let overlayMount: Promise<OverlayHandle | undefined> | undefined;
  let overlayGeneration = 0;
  let pageGeneration = 0;
  let regionsGeneration = 0;
  let translationsGeneration = 0;
  let currentIllustId: string | null = null;
  let currentMode: Mode = 'disabled';
  let regions: TextRegion[] = [];
  let tracked: TrackedImage[] = [];
  let languages: LanguageCode[] = [];
  let translations: Record<string, TranslationCandidate[] | undefined> = {};
  let pendingTranslations = new Set<string>();
  let pendingVotes: Record<string, VoteValue | null> = {};
  let voteSeq: Record<string, number> = {};
  let staleRegions = new Set<string>();
  let lockedCandidateIds: string[] = [];
  let sessionUserId: string | null = null;
  let sessionRole: Role = 'user';
  let openRegionId: string | null = null;
  let drawing = false;
  let drawn: DrawnRegion | null = null;
  let draft: OverlayDraft | null = null;
  let submitError: string | null = null;
  let panelMessage: PanelMessage | null = null;
  let submitting = false;

  const viewer = (): Viewer => ({
    userId: sessionUserId,
    role: sessionRole,
    source: PROVIDER_SOURCE,
  });

  const paint = () => {
    overlay?.update({
      regions: layoutRegions(regions, tracked).map((entry) => ({
        id: entry.region.id,
        box: entry.box,
        original: entry.region.original,
        authorId: entry.region.authorId,
      })),
      ui:
        currentMode === 'translation'
          ? 'translation'
          : currentMode === 'study'
            ? 'study'
            : 'none',
      languages,
      translations,
      votes: votesFromCandidates(translations, pendingVotes),
      lockedCandidateIds,
      panelMessage,
      viewer: viewer(),
      openRegionId,
      pages: tracked.map((image) => ({
        pageIndex: image.pageIndex,
        box: image.box,
      })),
      drawing,
      draft,
      submitError,
      submitting,
      onHover: (regionId) => {
        if (regionId && currentIllustId) {
          void loadTranslations(currentIllustId, regionId);
        }
      },
      onOpen: (regionId) => {
        openRegionId = regionId;
        if (currentIllustId) {
          void loadTranslations(currentIllustId, regionId);
        }
        paint();
      },
      onClose: () => {
        const closedRegionId = openRegionId;
        openRegionId = null;
        draft = null;
        submitError = null;
        panelMessage = null;
        paint();
        if (
          closedRegionId &&
          staleRegions.has(closedRegionId) &&
          currentIllustId
        ) {
          staleRegions.delete(closedRegionId);
          delete translations[closedRegionId];
          pendingTranslations.delete(closedRegionId);
          void loadTranslations(currentIllustId, closedRegionId);
        }
      },
      onVote: (candidateId, value) => {
        void applyVote(candidateId, value);
      },
      onStartDraw: () => {
        drawing = true;
        drawn = null;
        draft = null;
        submitError = null;
        openRegionId = null;
        paint();
      },
      onDrawn: (next) => {
        drawing = false;
        drawn = next;
        draft = {
          kind: 'region',
          pageIndex: next.pageIndex,
          box: next.box,
        };
        submitError = null;
        paint();
      },
      onCancelDraw: () => {
        drawing = false;
        drawn = null;
        draft = null;
        submitError = null;
        paint();
      },
      onAddTranslation: (regionId) => {
        draft = { kind: 'translation', regionId };
        submitError = null;
        paint();
      },
      onCancelSubmit: () => {
        draft = null;
        drawn = null;
        submitError = null;
        paint();
      },
      onSubmit: (values) => {
        void submitDraft(values);
      },
      onDeleteRegion: (regionId) => {
        void deleteRegion(regionId);
      },
      onDeleteCandidate: (candidateId) => {
        void deleteCandidate(candidateId);
      },
      onRestrictUser: (userId, kind, candidateId) => {
        void restrictUser(userId, kind, candidateId);
      },
    });
  };

  const unmountOverlay = () => {
    overlayGeneration += 1;
    overlayMount = undefined;
    overlay?.remove();
    overlay = undefined;
  };

  const resetSubmitUi = () => {
    drawing = false;
    drawn = null;
    draft = null;
    submitError = null;
    submitting = false;
  };

  const resetTranslationUi = () => {
    translations = {};
    pendingTranslations = new Set();
    pendingVotes = {};
    voteSeq = {};
    staleRegions = new Set();
    lockedCandidateIds = [];
    panelMessage = null;
    openRegionId = null;
    resetSubmitUi();
  };

  const ensureOverlay = async () => {
    if (overlay) {
      return overlay;
    }
    if (overlayMount) {
      return overlayMount;
    }

    const generation = overlayGeneration;
    overlayMount = (async () => {
      const mounted = await mountOverlay(ctx);
      if (generation !== overlayGeneration) {
        mounted.remove();
        return undefined;
      }

      overlay = mounted;
      paint();
      return overlay;
    })();

    try {
      return await overlayMount;
    } finally {
      if (generation === overlayGeneration) {
        overlayMount = undefined;
      }
    }
  };

  const bumpPage = () => {
    pageGeneration += 1;
    regionsGeneration += 1;
    translationsGeneration += 1;
  };

  const stillOnPage = (illustId: string, page: number) =>
    page === pageGeneration && currentIllustId === illustId;

  const stopPageWork = () => {
    bumpPage();
    currentIllustId = null;
    regions = [];
    tracked = [];
    resetTranslationUi();
    stopTracker?.();
    stopTracker = undefined;
    stopDetector?.();
    stopDetector = undefined;
    unmountOverlay();
    clearDetectionMarkers(root);
  };

  const loadRegions = async (illustId: string) => {
    const page = pageGeneration;
    const generation = ++regionsGeneration;
    const next = await requestRegions(illustId);
    if (
      generation !== regionsGeneration ||
      !stillOnPage(illustId, page) ||
      !next.ok
    ) {
      return;
    }
    regions = next.value;
    paint();
  };

  const loadTranslations = async (illustId: string, regionId: string) => {
    if (currentMode === 'disabled' || !stillOnPage(illustId, pageGeneration)) {
      return;
    }
    if (translations[regionId] || pendingTranslations.has(regionId)) {
      return;
    }

    pendingTranslations.add(regionId);
    const page = pageGeneration;
    const generation = translationsGeneration;
    const next = await requestTranslations(illustId, regionId);
    pendingTranslations.delete(regionId);
    if (
      generation !== translationsGeneration ||
      !stillOnPage(illustId, page) ||
      !next.ok
    ) {
      return;
    }
    translations = { ...translations, [regionId]: next.value };
    lockedCandidateIds = Object.values(translations)
      .flatMap((candidates) => candidates ?? [])
      .filter(
        (candidate) =>
          candidate.authorId === 'you' ||
          (sessionUserId !== null && candidate.authorId === sessionUserId),
      )
      .map((candidate) => candidate.id);
    paint();
  };

  const applyVote = async (candidateId: string, value: VoteValue | null) => {
    if (lockedCandidateIds.includes(candidateId)) {
      return;
    }

    let regionId: string | null = null;
    let previous: VoteValue | null | undefined;
    for (const [id, candidates] of Object.entries(translations)) {
      const match = candidates?.find(
        (candidate) => candidate.id === candidateId,
      );
      if (match) {
        regionId = id;
        previous =
          pendingVotes[candidateId] !== undefined
            ? pendingVotes[candidateId]
            : (match.myVote ?? null);
        translations = {
          ...translations,
          [id]: candidates?.map((candidate) =>
            candidate.id === candidateId
              ? applyVoteCounts(candidate, previous, value)
              : candidate,
          ),
        };
        break;
      }
    }

    pendingVotes = { ...pendingVotes, [candidateId]: value };
    const nextSeq = nextVoteSeq(voteSeq, candidateId);
    voteSeq = nextSeq.voteSeq;
    panelMessage = null;
    paint();

    const page = pageGeneration;
    const illustId = currentIllustId;
    const response = await sendRate(candidateId, value);
    if (!illustId || !stillOnPage(illustId, page)) {
      return;
    }
    if (!isCurrentVote(voteSeq, candidateId, nextSeq.seq)) {
      return;
    }
    if (!response.ok) {
      pendingVotes = restorePendingVote(pendingVotes, candidateId, previous);
      if (regionId && translations[regionId]) {
        translations = {
          ...translations,
          [regionId]: translations[regionId]?.map((candidate) =>
            candidate.id === candidateId
              ? applyVoteCounts(candidate, value, previous ?? null)
              : candidate,
          ),
        };
      }
      panelMessage = {
        targetId: candidateId,
        tone: 'error',
        text: rateErrorMessage(response.error),
      };
      paint();
      return;
    }

    pendingVotes = withoutPendingVote(pendingVotes, candidateId);
    if (regionId) {
      staleRegions.add(regionId);
    }
    if (!response.value.counted) {
      panelMessage = {
        targetId: candidateId,
        tone: 'notice',
        text: 'Your vote will count once your account is 3 days old.',
      };
      paint();
    }
  };

  const submitDraft = async (values: SubmitFormValues) => {
    const illustId = currentIllustId;
    const page = pageGeneration;
    if (!illustId || !draft || submitting) {
      return;
    }

    let payload: TranslationDraft;
    if (draft.kind === 'region') {
      if (!drawn) {
        return;
      }
      payload = {
        kind: 'region',
        illustId,
        pageIndex: drawn.pageIndex,
        box: drawn.box,
        original: values.original,
        flags: [],
      };
      payload.flags = computeFlags(payload, {
        regions,
        candidates: [],
      });
    } else {
      const candidates = translations[draft.regionId] ?? [];
      payload = {
        kind: 'translation',
        illustId,
        regionId: draft.regionId,
        language: values.language,
        text: values.text,
        flags: [],
      };
      payload.flags = computeFlags(payload, { regions, candidates });
    }

    submitting = true;
    submitError = null;
    paint();
    const response = await sendSubmit(payload);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    submitting = false;
    if (!response.ok) {
      submitError = submitErrorMessage(response.error, response.until);
      paint();
      return;
    }

    const regionId = response.value.regionId;
    delete translations[regionId];
    pendingTranslations.delete(regionId);
    draft = null;
    drawn = null;
    drawing = false;
    submitError = null;
    await loadRegions(illustId);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    await loadTranslations(illustId, regionId);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    openRegionId = regionId;
    paint();
  };

  const reloadRegion = async (illustId: string, regionId: string) => {
    delete translations[regionId];
    pendingTranslations.delete(regionId);
    await loadTranslations(illustId, regionId);
  };

  const deleteRegion = async (regionId: string) => {
    const illustId = currentIllustId;
    const page = pageGeneration;
    if (!illustId) {
      return;
    }
    panelMessage = null;
    paint();
    const response = await sendDeleteRegion(illustId, regionId);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    if (!response.ok) {
      panelMessage = {
        targetId: 'region',
        tone: 'error',
        text: moderationErrorMessage(response.error),
      };
      paint();
      return;
    }
    openRegionId = null;
    delete translations[regionId];
    pendingTranslations.delete(regionId);
    await loadRegions(illustId);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    paint();
  };

  const deleteCandidate = async (candidateId: string) => {
    const illustId = currentIllustId;
    const regionId = openRegionId;
    const page = pageGeneration;
    if (!illustId || !regionId) {
      return;
    }
    panelMessage = null;
    paint();
    const response = await sendDeleteCandidate(candidateId);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    if (!response.ok) {
      panelMessage = {
        targetId: candidateId,
        tone: 'error',
        text: moderationErrorMessage(response.error),
      };
      paint();
      return;
    }
    await reloadRegion(illustId, regionId);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    paint();
  };

  const restrictUser = async (
    userId: string,
    kind: RestrictionKind | null,
    candidateId: string,
  ) => {
    const illustId = currentIllustId;
    const regionId = openRegionId;
    const page = pageGeneration;
    if (!illustId || !regionId) {
      return;
    }
    panelMessage = null;
    paint();
    const response = await sendRestrictUser(userId, kind);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    if (!response.ok) {
      panelMessage = {
        targetId: candidateId,
        tone: 'error',
        text: moderationErrorMessage(response.error),
      };
      paint();
      return;
    }
    await reloadRegion(illustId, regionId);
    if (!stillOnPage(illustId, page)) {
      return;
    }
    paint();
  };

  const startPageWork = () => {
    if (stopDetector) {
      return;
    }

    stopDetector = startPageDetector(ctx, ({ illustId, images }) => {
      applyDetectionMarkers(root, illustId, images.length);
      stopTracker?.();
      stopTracker = undefined;
      tracked = [];

      if (!illustId) {
        currentIllustId = null;
        bumpPage();
        regions = [];
        resetTranslationUi();
        unmountOverlay();
        return;
      }

      const idChanged = currentIllustId !== illustId;
      currentIllustId = illustId;
      if (idChanged) {
        bumpPage();
        regions = [];
        resetTranslationUi();
        void loadRegions(illustId);
      }

      void ensureOverlay();

      if (images.length > 0) {
        stopTracker = trackImages(ctx, images, (next) => {
          tracked = next;
          paint();
        });
      } else {
        paint();
      }
    });
  };

  const syncMode = (mode: Mode) => {
    currentMode = mode;
    applyMode(root, mode);
    if (mode === 'disabled') {
      stopPageWork();
      return;
    }
    resetTranslationUi();
    startPageWork();
    paint();
  };

  const [initialMode, initialLanguages, initialSession] = await Promise.all([
    getMode(),
    getLanguages(),
    getSession(),
  ]);
  languages = initialLanguages;
  sessionUserId = initialSession?.userId ?? null;
  sessionRole = initialSession?.role ?? 'user';
  currentMode = initialMode;

  if (initialMode !== 'disabled') {
    syncMode(initialMode);
  }

  const unwatchMode = modeItem.watch((value) => {
    syncMode(parseMode(value));
  });
  const unwatchLanguages = languagesItem.watch(() => {
    void getLanguages().then((next) => {
      languages = next;
      paint();
    });
  });
  const unwatchSession = sessionItem.watch(() => {
    void getSession().then((session) => {
      sessionUserId = session?.userId ?? null;
      sessionRole = session?.role ?? 'user';
      lockedCandidateIds = Object.values(translations)
        .flatMap((candidates) => candidates ?? [])
        .filter(
          (candidate) =>
            candidate.authorId === 'you' ||
            (sessionUserId !== null && candidate.authorId === sessionUserId),
        )
        .map((candidate) => candidate.id);
      paint();
    });
  });
  ctx.onInvalidated(() => {
    unwatchMode();
    unwatchLanguages();
    unwatchSession();
    stopPageWork();
    root.removeAttribute(MODE_ATTRIBUTE);
  });
}
