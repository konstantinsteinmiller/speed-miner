// The painted button icon for a name, or null while it is not painted (then the label stands alone).
import { artUrl, hasArt } from './art.js'

export type BtnIcon = 'drill' | 'surface' | 'upgrade' | 'paint' | 'core' | 'collect' | 'video' | 'rocket' | 'later' | 'reset' | 'close' | 'claim'
export const btnIcon = (name: BtnIcon): string | null => (hasArt(`btn/${name}`) ? artUrl(`btn/${name}`) : null)
