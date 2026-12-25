// The installed version, and the check of the version a look's designs were approved under.

/**
 * The installed version of moquette, such as "0.6.0".
 * @type {string}
 */
export const version = "0.5.0";

// major.minor, as a look's `moquette` holds it
const MAJOR_MINOR = /^(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/**
 * Internal, not part of the package's API: the error for a look whose `moquette` names a version whose drawings may differ
 * from `installed`'s (before 1.0 another minor, from 1.0 another major, older or newer), else null. Throws if `declared`
 * isn't major.minor.
 * @param {unknown} declared  the look's `moquette`
 * @param {string} [installed]  the installed version, major.minor.patch (default: this one)
 * @returns {string | null}
 */
export function versionMismatch(declared, installed = version) {
  const m = typeof declared === "string" && MAJOR_MINOR.exec(declared);
  if (!m)
    throw new Error(
      `the look's moquette must be the major.minor version its designs were approved under, such as "0.6"; it is ${JSON.stringify(declared)}`,
    );
  const [major, minor] = installed.split(".").map(Number);
  const same = Number(m[1]) === major && (major >= 1 || Number(m[2]) === minor);
  if (same) return null;
  const mine = `${major}.${minor}`;
  return `the look's designs were approved under moquette ${declared}; this is ${mine}: list the items that draw differently with changesSince, using createGenerator(look, { upgrading: true }), then set the look's moquette to "${mine}"`;
}
