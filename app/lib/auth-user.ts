// Application identity. Provider subject IDs remain unchanged during this
// compatibility step; persistent cross-provider account mapping is not yet built.
export type AuthenticatedUser = {
  userId: string;
  displayName: string;
  email: string;
  fullName: string | null;
};
