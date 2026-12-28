/** Checkout addresses we're willing to send travellers to. */
export const isWetravelUrl = (u: string | null | undefined): u is string => Boolean(u && /^https:\/\/([a-z0-9-]+\.)*(wetravel\.com|wetravel\.to)\//.test(u));
