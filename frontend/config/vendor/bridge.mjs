export const vendor = globalThis.__xgrcVendor;

if (!vendor) throw new Error('The protected runtime did not initialize.');
