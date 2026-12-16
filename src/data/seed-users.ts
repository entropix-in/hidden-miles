export type SeedUser = {
  name: string;
  email: string;
  phone: string;
  /** Plain-text password, hashed before it is stored. */
  password: string;
  /** Seed accounts skip email verification so they can sign in immediately. */
  emailVerified?: boolean;
};

/**
 * Starter traveller accounts created by `pnpm db:seed` / `pnpm db:seed:users`.
 * These are regular customer accounts, not admin accounts.
 */
export const seedUsers: SeedUser[] = [
  {
    name: "Demo Traveller",
    email: "traveller@hiddenmiles.com",
    phone: "+91 98765 43210",
    password: "Traveller123",
    emailVerified: true,
  },
];
