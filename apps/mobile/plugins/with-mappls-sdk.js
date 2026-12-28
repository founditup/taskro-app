const fs = require("fs");
const path = require("path");
const {
  createRunOncePlugin,
  withProjectBuildGradle,
  withDangerousMod,
  withSettingsGradle,
} = require("@expo/config-plugins");

const MAPPLS_REPOSITORY = 'maven { url "https://maven.mappls.com/repository/mappls/" }';

function copyCredential(source, destination) {
  if (!source) return undefined;
  const resolved = path.resolve(source);
  if (!fs.existsSync(resolved)) throw new Error(`Mappls credential file was not found: ${resolved}`);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(resolved, destination);
  return destination;
}

function withMapplsAndroidRepository(config) {
  config = withSettingsGradle(config, (mod) => {
    if (!mod.modResults.contents.includes("maven.mappls.com")) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /mavenCentral\(\)/,
        `mavenCentral()\n      ${MAPPLS_REPOSITORY}`,
      );
    }
    return mod;
  });
  return withProjectBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes("maven.mappls.com")) {
      const allProjects = /allprojects\s*\{[\s\S]*?repositories\s*\{[\s\S]*?mavenCentral\(\)/;
      mod.modResults.contents = mod.modResults.contents.replace(
        allProjects,
        (match) => `${match}\n    ${MAPPLS_REPOSITORY}`,
      );
    }
    return mod;
  });
}

function withMapplsAndroidCredentials(config) {
  return withDangerousMod(config, ["android", (mod) => {
    const appRoot = path.join(mod.modRequest.platformProjectRoot, "app");
    for (const source of [process.env.MAPPLS_ANDROID_CONF_PATH, process.env.MAPPLS_ANDROID_OLF_PATH]) {
      if (source) copyCredential(source, path.join(appRoot, path.basename(source)));
    }
    return mod;
  }]);
}

function withMapplsSdk(config) {
  config = withMapplsAndroidRepository(config);
  config = withMapplsAndroidCredentials(config);
  return config;
}

module.exports = createRunOncePlugin(withMapplsSdk, "taskro-mappls-sdk", "1.0.0");
