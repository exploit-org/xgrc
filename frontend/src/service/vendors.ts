import { API } from '../constant/api.ts';
import { vendorDetail, type VendorAgreement, type VendorAgreementInput, type VendorAssurance, type VendorAssuranceInput, type VendorChange, type VendorDetail } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { amend } from './amend.ts';

function toAgreement({ file, ...agreement }: VendorAgreement): VendorAgreementInput {
  return { ...agreement, fileHash: file?.hash ?? null };
}

/** A document that is already there, for sending it back as it is. */
export function toAssuranceInput({ proof: { location, documentHash, file }, ...assurance }: VendorAssurance): VendorAssuranceInput {
  return { ...assurance, proof: { location, documentHash, fileHash: file?.hash ?? null } };
}

/** An approval of somebody stays. It never has to be sent again. */
function toVendorChange({ state }: VendorDetail): VendorChange {
  const { approvedBy: _approvedBy, approvedAt: _approvedAt, review: _review, recordedBy: _by, recordedAt: _at, sequence: _sequence, owner, agreement, assurances, ...change } = state;

  return { ...change, agreement: agreement && toAgreement(agreement), assurances: assurances.map(toAssuranceInput), owner: owner && { personId: owner.personId, name: owner.name }, approve: false, newReview: null };
}

export function changeVendor(vendor: VendorDetail, change: Partial<VendorChange>): Promise<VendorDetail | null> {
  return amend({ path: itemPath(API.vendors, vendor.summary.id), schema: vendorDetail, current: toVendorChange(vendor), change, toChange: toVendorChange });
}
