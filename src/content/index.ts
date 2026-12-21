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
import type { Viewer } from '../lib/permissions';
import {
  debugOverlayItem,
  getDebugOverlay,
  getLanguages,
  getMode,
  getProviderSource,
  getSession,
  languagesItem,
  modeItem,
  parseDebugOverlay,
  parseMode,
  parseProviderSource,
  providerSourceItem,
  sessionItem,
  type LanguageCode,
  type Mode,
  type ProviderSource,
  type VoteValue,
  type Votes,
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
import type { SubmitFormValues } from './overlay/SubmitForm';
import { trackImages, type TrackedImage } from './tracker';

function submitErrorMessage(code: SubmitErrorCode, until?: string): string {
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to submit.';
  }
  if (code === 'invalid') {
    return 'The submission is invalid.';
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

function votesFromCandidates(
  translations: Record<string, TranslationCandidate[] | undefined>,
  pendingVotes: Record<string, VoteValue | null>,
): Votes {
  const votes: Votes = {};
  for (const candidates of Object.values(translations)) {
    for (const candidate of candidates ?? []) {
      const pending = pendingVotes[candidate.id];
      const value = pending !== undefined ? pending : candidate.myVote;
      if (value === 1 || value === -1) {
        votes[candidate.id] = value;
      }
    }
  }
  for (const [candidateId, value] of Object.entries(pendingVotes)) {
    if (value === 1 || value === -1) {
      votes[candidateId] = value;
    } else {
      delete votes[candidateId];
    }
  }
  return votes;
}

function applyVoteCounts(
  candidate: TranslationCandidate,
  previous: VoteValue | null | undefined,
  next: VoteValue | null,
): TranslationCandidate {
  let upvotes = candidate.upvotes;
  let downvotes = candidate.downvotes;
  if (previous === 1) {
    upvotes = Math.max(0, upvotes - 1);
  } else if (previous === -1) {
    downvotes = Math.max(0, downvotes - 1);
  }
  if (next === 1) {
    upvotes += 1;
  } else if (next === -1) {
    downvotes += 1;
  }
  return { ...candidate, upvotes, downvotes, myVote: next };
}

export async function startContent(ctx: ContentScriptContext): Promise<void> {
  const root = document.documentElement;
  let stopDetector: (() => void) | undefined;
  let stopTracker: (() => void) | undefined;
  let overlay: OverlayHandle | undefined;
  let overlayMount: Promise<OverlayHandle | undefined> | undefined;
  let overlayGeneration = 0;
  let fetchGeneration = 0;
  let currentIllustId: string | null = null;
  let currentMode: Mode = 'disabled';
  let regions: TextRegion[] = [];
  let tracked: TrackedImage[] = [];
  let debug = false;
  let languages: LanguageCode[] = [];
  let translations: Record<string, TranslationCandidate[] | undefined> = {};
  let pendingTranslations = new Set<string>();
  let pendingVotes: Record<string, VoteValue | null> = {};
  let staleRegions = new Set<string>();
  let lockedCandidateIds: string[] = [];
  let sessionUserId: string | null = null;
  let sessionRole: Role = 'user';
  let providerSource: ProviderSource = 'mock';
  let openRegionId: string | null = null;
  let drawing = false;
  let drawn: DrawnRegion | null = null;
  let draft: OverlayDraft | null = null;
  let submitError: string | null = null;
  let voteError: string | null = null;
  let voteNotice: string | null = null;
  let moderationError: string | null = null;
  let submitting = false;

  const viewer = (): Viewer => ({
    userId: sessionUserId,
    role: sessionRole,
    source: providerSource,
  });

  const paint = () => {
    overlay?.update({
      regions: layoutRegions(regions, tracked).map((entry) => ({
        id: entry.region.id,
        box: entry.box,
        original: entry.region.original,
        authorId: entry.region.authorId,
      })),
      debug,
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
      voteError,
      voteNotice,
      moderationError,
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
        if (regionId) {
          void loadTranslations(regionId);
        }
      },
      onOpen: (regionId) => {
        openRegionId = regionId;
        void loadTranslations(regionId);
        paint();
      },
      onClose: () => {
        const closedRegionId = openRegionId;
        openRegionId = null;
        draft = null;
        submitError = null;
        voteError = null;
        voteNotice = null;
        moderationError = null;
        paint();
        if (closedRegionId && staleRegions.has(closedRegionId)) {
          staleRegions.delete(closedRegionId);
          delete translations[closedRegionId];
          pendingTranslations.delete(closedRegionId);
          void loadTranslations(closedRegionId);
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
      onRestrictUser: (userId, kind) => {
        void restrictUser(userId, kind);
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
    staleRegions = new Set();
    lockedCandidateIds = [];
    voteError = null;
    voteNotice = null;
    moderationError = null;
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

  const stopPageWork = () => {
    fetchGeneration += 1;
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
    const generation = ++fetchGeneration;
    const next = await requestRegions(illustId);
    if (generation !== fetchGeneration || currentIllustId !== illustId) {
      return;
    }
    regions = next;
    paint();
  };

  const loadTranslations = async (regionId: string) => {
    const illustId = currentIllustId;
    if (!illustId || currentMode === 'disabled') {
      return;
    }
    if (translations[regionId] || pendingTranslations.has(regionId)) {
      return;
    }

    pendingTranslations.add(regionId);
    const generation = fetchGeneration;
    const next = await requestTranslations(illustId, regionId);
    pendingTranslations.delete(regionId);
    if (generation !== fetchGeneration || currentIllustId !== illustId) {
      return;
    }
    translations = { ...translations, [regionId]: next };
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
    voteError = null;
    voteNotice = null;
    paint();

    const response = await sendRate(candidateId, value);
    if (!response.ok) {
      pendingVotes = { ...pendingVotes };
      if (previous === 1 || previous === -1) {
        pendingVotes[candidateId] = previous;
      } else {
        delete pendingVotes[candidateId];
      }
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
      voteError = rateErrorMessage(response.error);
      paint();
      return;
    }

    if (regionId) {
      staleRegions.add(regionId);
    }
    if (!response.value.counted) {
      voteNotice = 'Your vote will count once your account is 3 days old.';
      paint();
    }
  };

  const submitDraft = async (values: SubmitFormValues) => {
    const illustId = currentIllustId;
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
    await loadTranslations(regionId);
    openRegionId = regionId;
    paint();
  };

  const reloadRegion = async (regionId: string) => {
    delete translations[regionId];
    pendingTranslations.delete(regionId);
    await loadTranslations(regionId);
  };

  const deleteRegion = async (regionId: string) => {
    const illustId = currentIllustId;
    if (!illustId) {
      return;
    }
    moderationError = null;
    paint();
    const response = await sendDeleteRegion(illustId, regionId);
    if (!response.ok) {
      moderationError = moderationErrorMessage(response.error);
      paint();
      return;
    }
    openRegionId = null;
    delete translations[regionId];
    pendingTranslations.delete(regionId);
    await loadRegions(illustId);
    paint();
  };

  const deleteCandidate = async (candidateId: string) => {
    const illustId = currentIllustId;
    const regionId = openRegionId;
    if (!illustId || !regionId) {
      return;
    }
    moderationError = null;
    paint();
    const response = await sendDeleteCandidate(candidateId);
    if (!response.ok) {
      moderationError = moderationErrorMessage(response.error);
      paint();
      return;
    }
    await reloadRegion(regionId);
    paint();
  };

  const restrictUser = async (userId: string, kind: RestrictionKind | null) => {
    const regionId = openRegionId;
    if (!regionId) {
      return;
    }
    moderationError = null;
    paint();
    const response = await sendRestrictUser(userId, kind);
    if (!response.ok) {
      moderationError = moderationErrorMessage(response.error);
      paint();
      return;
    }
    await reloadRegion(regionId);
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
        fetchGeneration += 1;
        regions = [];
        resetTranslationUi();
        unmountOverlay();
        return;
      }

      const idChanged = currentIllustId !== illustId;
      currentIllustId = illustId;
      if (idChanged) {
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

  const [
    initialMode,
    initialDebug,
    initialLanguages,
    initialSession,
    initialSource,
  ] = await Promise.all([
    getMode(),
    getDebugOverlay(),
    getLanguages(),
    getSession(),
    getProviderSource(),
  ]);
  debug = initialDebug;
  languages = initialLanguages;
  sessionUserId = initialSession?.userId ?? null;
  sessionRole = initialSession?.role ?? 'user';
  providerSource = initialSource;
  currentMode = initialMode;

  if (initialMode !== 'disabled') {
    syncMode(initialMode);
  }

  const unwatchMode = modeItem.watch((value) => {
    syncMode(parseMode(value));
  });
  const unwatchDebug = debugOverlayItem.watch((value) => {
    debug = parseDebugOverlay(value);
    paint();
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
  const unwatchProvider = providerSourceItem.watch((value) => {
    providerSource = parseProviderSource(value);
    const illustId = currentIllustId;
    if (!illustId || currentMode === 'disabled') {
      paint();
      return;
    }
    resetTranslationUi();
    void loadRegions(illustId);
  });

  ctx.onInvalidated(() => {
    unwatchMode();
    unwatchDebug();
    unwatchLanguages();
    unwatchSession();
    unwatchProvider();
    stopPageWork();
    root.removeAttribute(MODE_ATTRIBUTE);
  });
}
