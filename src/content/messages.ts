import type {
  ModerationErrorCode,
  RateErrorCode,
  ReportErrorCode,
  RequestErrorCode,
  SubmitErrorCode,
} from '../lib/types';

export function submitErrorMessage(
  code: SubmitErrorCode,
  until?: string,
): string {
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

export function moderationErrorMessage(
  code: ModerationErrorCode,
  action: 'delete' | 'edit' = 'delete',
): string {
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to do that.';
  }
  if (code === 'forbidden' || code === 'unsupported') {
    return 'You cannot do that.';
  }
  if (code === 'has_translations') {
    return action === 'edit'
      ? 'This region has a translation now, so only a moderator can change it.'
      : 'Delete the translations on this region first.';
  }
  if (code === 'invalid') {
    return action === 'edit'
      ? 'The region change is invalid.'
      : 'The original text is invalid.';
  }
  return 'Could not complete that action. Try again.';
}

export function reportErrorMessage(
  code: ReportErrorCode,
  until?: string,
): string {
  if (code === 'unauthorized') {
    return 'Sign in from the PixivLingo popup to report.';
  }
  if (code === 'restricted') {
    if (until === 'permanent') {
      return 'Your account can no longer send reports.';
    }
    if (until) {
      const date = new Date(until);
      const when = Number.isNaN(date.getTime()) ? until : date.toLocaleString();
      return `You can send reports again after ${when}.`;
    }
  }
  if (code === 'already_reported') {
    return 'You already have an open report on this.';
  }
  if (code === 'rate_limited') {
    return 'You have sent too many reports. Try again later.';
  }
  if (code === 'invalid') {
    return 'The report is invalid.';
  }
  if (code === 'forbidden' || code === 'unsupported') {
    return 'You cannot do that.';
  }
  if (code === 'not_found') {
    return 'That item is no longer available.';
  }
  return 'Could not send the report. Try again.';
}

export function requestSignInMessage(): string {
  return 'Sign in from the popup to request a translation.';
}

export function requestErrorMessage(code: RequestErrorCode): string {
  if (code === 'unauthorized') {
    return requestSignInMessage();
  }
  if (code === 'invalid_language') {
    return 'That language is not available.';
  }
  if (code === 'rate_limited') {
    return 'You have changed translation requests too many times. Try again later.';
  }
  return 'Could not save the request. Try again.';
}

export function rateErrorMessage(code: RateErrorCode): string {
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
