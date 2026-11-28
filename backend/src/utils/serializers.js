// Fields of a user that are safe to send to the client (never the password hash).
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  activatedAt: true,
  managerId: true,
  createdAt: true,
  updatedAt: true,
  manager: { select: { id: true, name: true, email: true } },
};

const personSelect = { select: { id: true, name: true, email: true } };

export const claimInclude = {
  employee: personSelect,
  manager: personSelect,
  review: { include: { reviewer: { select: { id: true, name: true } } } },
};

/** Converts a Prisma claim into the JSON shape used by the API (hides the server file path). */
export function toClaimDTO(claim) {
  if (!claim) return claim;
  const { receiptPath, ...rest } = claim;
  return {
    ...rest,
    amount: Number(claim.amount),
    date: claim.date.toISOString().slice(0, 10),
    hasReceipt: Boolean(receiptPath),
  };
}
