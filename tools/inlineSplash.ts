/**
 * The loading screen arrives whole with the first HTML response. Every picture index.html names for it (backdrop, logo,
 * the painted loading bar and its parts) is written into the page as a data URI, in dev and in every build, so a cold
 * load paints them with the page instead of popping them in one by one. index.html itself keeps the plain paths.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** The loading screen's own pictures under public/images/brand/. */
const SPLASH_IMAGE = /\/images\/brand\/(speed-miner-logo|loader-bg|load-[a-z]+)\.webp/g

export const inlineSplashImages = (html: string, publicDir: string): string =>
  html.replace(SPLASH_IMAGE, (path) => `data:image/webp;base64,${readFileSync(resolve(publicDir, `.${path}`)).toString('base64')}`)
