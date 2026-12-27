/** Business details set at build time once the company is registered. Never invented. */
export const SELLER = {
  name: process.env.NEXT_PUBLIC_SELLER_NAME ?? "",
  kra: process.env.NEXT_PUBLIC_SELLER_KRA_PIN ?? "",
  address: process.env.NEXT_PUBLIC_SELLER_ADDRESS ?? "",
  email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "",
  odpc: process.env.NEXT_PUBLIC_ODPC_REG_NO ?? "",
};
export const pending = (v: string, label: string) => v || `[${label}: pending registration]`;
