import { describe, expect, it } from 'vitest';
import {
  BETA_NAME,
  BETA_TESTING_NOTICE,
  EXTENSION_DESCRIPTION,
  EXTENSION_NAME,
  GECKO_BETA_ID,
  GECKO_DATA_COLLECTION_REQUIRED,
  GECKO_RELEASE_ID,
  GECKO_STRICT_MIN_VERSION,
  extensionDescription,
  extensionName,
  geckoSettings,
  isBetaChannel,
  outputDirTemplate,
  zipArtifactTemplate,
} from './release-channel';

describe('isBetaChannel', () => {
  it('turns the tester channel on only for beta', () => {
    expect(isBetaChannel('beta')).toBe(true);
    expect(isBetaChannel(' beta ')).toBe(true);
    expect(isBetaChannel('release')).toBe(false);
    expect(isBetaChannel('')).toBe(false);
    expect(isBetaChannel(undefined)).toBe(false);
  });
});

describe('extensionName', () => {
  it('adds BETA to the tester name', () => {
    expect(extensionName(false)).toBe(EXTENSION_NAME);
    expect(extensionName(true)).toBe(BETA_NAME);
  });
});

describe('extensionDescription', () => {
  it('adds the Chrome beta-testing sentence to the tester description', () => {
    expect(extensionDescription(false)).toBe(EXTENSION_DESCRIPTION);
    expect(extensionDescription(true)).toBe(
      `${EXTENSION_DESCRIPTION} ${BETA_TESTING_NOTICE}`,
    );
  });
});

describe('outputDirTemplate', () => {
  it('keeps mock, beta, and production output in separate folders', () => {
    expect(outputDirTemplate({ useMock: true, beta: false })).toBe(
      '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}-mock',
    );
    expect(outputDirTemplate({ useMock: true, beta: true })).toBe(
      '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}-mock',
    );
    expect(outputDirTemplate({ useMock: false, beta: true })).toBe(
      '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}-beta',
    );
    expect(outputDirTemplate({ useMock: false, beta: false })).toBe(
      '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}',
    );
  });
});

describe('zipArtifactTemplate', () => {
  it('keeps tester zips from overwriting a production zip of the same version', () => {
    expect(zipArtifactTemplate(true)).toBe(
      '{{name}}-{{packageVersion}}-{{browser}}-beta.zip',
    );
    expect(zipArtifactTemplate(false)).toBe(
      '{{name}}-{{packageVersion}}-{{browser}}{{modeSuffix}}.zip',
    );
  });
});

describe('geckoSettings', () => {
  it('uses a different add-on id for the tester channel', () => {
    expect(geckoSettings(false).id).toBe(GECKO_RELEASE_ID);
    expect(geckoSettings(true).id).toBe(GECKO_BETA_ID);
    expect(geckoSettings(true).id).not.toBe(geckoSettings(false).id);
  });

  it('declares the Firefox data-collection categories a remote build needs', () => {
    expect(geckoSettings(false)).toEqual({
      id: GECKO_RELEASE_ID,
      strict_min_version: GECKO_STRICT_MIN_VERSION,
      data_collection_permissions: {
        required: [...GECKO_DATA_COLLECTION_REQUIRED],
      },
    });
  });
});
