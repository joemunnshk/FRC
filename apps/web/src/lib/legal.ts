import terms from '../../../../LEGAL-terms.md?raw'
import privacy from '../../../../LEGAL-privacy.md?raw'

/**
 * The two legal documents, and whether they are finished.
 *
 * They were drafted with placeholders for the handful of facts nobody but
 * the owner can supply: the contact address, the jurisdiction, the name to
 * publish under. A terms page that says [CONTACT EMAIL] where the takedown
 * address should be is worse than no terms page, so neither renders, neither
 * is linked and neither is put in the sitemap until the placeholders are
 * gone. Fill them in the Markdown files and both pages appear.
 */
export const TERMS_SOURCE = terms
export const PRIVACY_SOURCE = privacy

const UNFILLED = /\[(CONTACT EMAIL|OWNER NAME OR HANDLE|JURISDICTION|DATE|RETENTION PERIOD|CORRECTION FORM URL)\]/

export const LEGAL_READY = !UNFILLED.test(terms) && !UNFILLED.test(privacy)
