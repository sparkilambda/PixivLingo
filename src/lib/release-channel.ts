export const EXTENSION_NAME = 'PixivLingo';
export const EXTENSION_DESCRIPTION =
  'Translations on Pixiv artwork, for learning Japanese.';
export const BETA_NAME = 'PixivLingo BETA';
export const BETA_TESTING_NOTICE = 'THIS EXTENSION IS FOR BETA TESTING';

export const GECKO_RELEASE_ID = 'pixiv-lingo@sparkilambda';
export const GECKO_BETA_ID = 'pixiv-lingo-beta@sparkilambda';
/** Firefox 140 is the first desktop release with built-in data-collection consent. */
export const GECKO_STRICT_MIN_VERSION = '140.0';

/**
 * Required Firefox data-collection categories for what a remote build sends.
 * `none` is not used: the Worker receives account, artwork, and submission data.
 */
export const GECKO_DATA_COLLECTION_REQUIRED = [
  'authenticationInfo',
  'personallyIdentifyingInfo',
  'browsingActivity',
  'websiteContent',
] as const;

/** `WXT_RELEASE_CHANNEL=beta` turns the tester channel on. Any other value is release. */
export function isBetaChannel(value: string | undefined): boolean {
  return value?.trim() === 'beta';
}

export function extensionName(beta: boolean): string {
  return beta ? BETA_NAME : EXTENSION_NAME;
}

export function extensionDescription(beta: boolean): string {
  return beta
    ? `${EXTENSION_DESCRIPTION} ${BETA_TESTING_NOTICE}`
    : EXTENSION_DESCRIPTION;
}

export function outputDirTemplate(input: {
  useMock: boolean;
  beta: boolean;
}): string {
  const base = '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}';
  if (input.useMock) {
    return `${base}-mock`;
  }
  if (input.beta) {
    return `${base}-beta`;
  }
  return base;
}

export function zipArtifactTemplate(beta: boolean): string {
  return beta
    ? '{{name}}-{{packageVersion}}-{{browser}}-beta.zip'
    : '{{name}}-{{packageVersion}}-{{browser}}{{modeSuffix}}.zip';
}

export function geckoSettings(beta: boolean): {
  id: string;
  strict_min_version: string;
  data_collection_permissions: {
    required: (typeof GECKO_DATA_COLLECTION_REQUIRED)[number][];
  };
} {
  return {
    id: beta ? GECKO_BETA_ID : GECKO_RELEASE_ID,
    strict_min_version: GECKO_STRICT_MIN_VERSION,
    data_collection_permissions: {
      required: [...GECKO_DATA_COLLECTION_REQUIRED],
    },
  };
}
