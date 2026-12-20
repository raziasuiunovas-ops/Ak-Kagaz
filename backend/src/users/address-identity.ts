type AddressIdentity = {
  addressLine1: string; addressLine2?: string | null; city: string;
  region?: string | null; country?: string | null;
};

const normalize = (value?: string | null) => (value ?? '').normalize('NFKC').toLocaleLowerCase('ru')
  .replace(/ё/g, 'е').replace(/[.,;:]/g, ' ').replace(/\s+/g, ' ').trim();

function street(value: string) {
  return normalize(value).replace(/^(улица|ул)\s+/, '');
}

// Missing region information is common in older addresses. Apartment and office
// details remain part of the identity so distinct delivery destinations stay separate.
export function sameAddress(a: AddressIdentity, b: AddressIdentity) {
  const ar = normalize(a.region), br = normalize(b.region);
  return normalize(a.country || 'KG') === normalize(b.country || 'KG') &&
    normalize(a.city) === normalize(b.city) && street(a.addressLine1) === street(b.addressLine1) &&
    normalize(a.addressLine2) === normalize(b.addressLine2) && (!ar || !br || ar === br);
}

export function addressGroups<T extends AddressIdentity>(addresses: T[]): T[][] {
  const groups: T[][] = [];
  for (const address of addresses) {
    const group = groups.find((items) => items.every((item) => sameAddress(item, address)));
    if (group) group.push(address);
    else groups.push([address]);
  }
  return groups;
}
