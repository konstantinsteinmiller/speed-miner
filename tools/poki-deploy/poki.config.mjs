// Per-project settings for `pnpm deploy:poki`.
//
// `team` and `gameId` come straight out of the P4D URL of the game's Versions
// page:
//   https://app.poki.dev/<team>/games/<gameId>/versions

export default {
  team: 'hyperg8',
  // Speed Miner's own P4D game id. Left empty until the game exists in P4D: an id copied from another
  // project would upload THIS build over THAT game. deploy.mjs refuses to run
  // until it is set.
  gameId: '0a6b2126-97fd-441e-9b10-8ace26b9e8d1',
  gameName: 'Speed Miner',

  build: 'pnpm build:poki',
  dist: 'dist',
  zip: 'dist/speed-miner-poki.zip',

  /** Pack `dist` into `zip` with the pipeline's own zip writer instead of
   *  trusting the build script's `tar -a -cf`, which silently produces a TAR
   *  named `.zip` whenever GNU tar wins the PATH. Leave this on. */
  repack: true,
  /** Extra files to keep out of the upload (backups and nested zips are
   *  already excluded). */
  zipExclude: () => false,

  /** What the version is called in P4D. Keep the version number in it — it is
   *  the only thing tying a live build back to a commit. */
  /** The required "what this update includes" multi-select on the Create Version form (names exactly as Poki lists them; --update-types a,b overrides). */
  updateTypes: ['Bug Fixes'],

  versionName: version => `Speed Miner ${version}`,

  /** Extra hosts the gates and the runtime sweep should accept. Anything here
   *  needs a matching per-URL approval in P4D → Settings → CSP. */
  allowHosts: [],

  qa: {
    playMs: 45000,          // how long the harness actually plays before judging
    adWaitMs: 180000,       // how long to wait for a commercial break (the first 120 s of PLAY are ad-free, useAdQuiet.ts; paused time does not count)
  },

  /** Surfaces this game actually has. They decide whether a checklist step is
   *  "not applicable" or a real question — a game WITH usernames must not have
   *  its profanity-filter step reported as n/a. */
  declares: {
    usernames: false,
    chat: false,
  },

  /** Expressions evaluated INSIDE the game's iframe during the QA pass. */
  hooks: {
    /** A snapshot that must survive a reload. Key names plus value lengths,
     *  rather than values: a timestamp or a session id changes on every boot
     *  and would fail a save that is working perfectly. */
    readProgress: `(() => {
      const skip = /^(poki_|inspector-|_ga|debug|fps)/
      const out = {}
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (!k || skip.test(k)) continue
        out[k] = (localStorage.getItem(k) || '').length
      }
      return out
    })()`,

    /** Open the game's rewarded-ad flow. A rewarded break can only be started
     *  by the player, so there is no generic way to do this — point it at
     *  whatever the game exposes, or leave it null and the step is reported
     *  as unproven rather than silently ticked. */
    triggerRewarded: null,
  },
}
