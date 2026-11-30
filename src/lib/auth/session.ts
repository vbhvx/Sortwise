import { auth, currentUser } from '@clerk/nextjs/server';
import { Role } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';

export interface AuthSession {
  userId: string;
  email: string;
  fullName: string;
  organizationId: string;
  organizationName: string;
  role: Role;
}

// Clerk proves who the caller is; organization and role come from our own
// database, keyed by the caller's verified primary email address.
export async function getSession(): Promise<AuthSession | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const user = await currentUser();
  const email = user?.primaryEmailAddress?.emailAddress;
  if (!email || user?.primaryEmailAddress?.verification?.status !== 'verified') {
    return null;
  }

  return authenticateUser(email);
}

export async function authenticateUser(email: string): Promise<AuthSession | null> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      memberships: {
        include: {
          organization: true,
        },
      },
    },
  });

  if (!user || !user.isActive || user.memberships.length === 0) {
    return null;
  }

  const primaryMembership = user.memberships[0];

  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    organizationId: primaryMembership.organizationId,
    organizationName: primaryMembership.organization.name,
    role: primaryMembership.role,
  };
}
