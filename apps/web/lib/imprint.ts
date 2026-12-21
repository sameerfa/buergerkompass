// Impressum / Legal notice. Fill in the provider's details here; the page shows German (legally binding)
// and English. Until `name` and `address` are filled, the page says the details are still missing,
// never a made-up provider.

export const IMPRINT = {
  /** Provider (Diensteanbieter): full name of the person, or of the organisation and who represents it. */
  name: "Tom Gottlob",
  /** Postal address where the provider can be served (no P.O. box): street and number, postcode and city. */
  address: ["Musterweg 1", "00000 Hamburg"],
  email: "contact@buergerkompass.com",
  /** A second quick way to reach us (phone), optional. */
  phone: "",
  /** Responsible for editorial content (§ 18 Abs. 2 MStV): name and address, if different from the provider. */
  editor: { name: "", address: [] as string[] },
}

export const imprintComplete = () => Boolean(IMPRINT.name.trim() && IMPRINT.address.length)
