import { Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { AuthenticatedRequest } from '../middleware/auth';
import { ValidationError, AuthorizationError, NotFoundError } from '../middleware/errorHandler';

const JWT_SECRET = process.env.JWT_SECRET || 'brandvoice-dev-jwt-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export class TeamController {
  /**
   * 1. Get Members Roster + Current Workspace
   */
  async getMembers(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user?.organizationId) {
        throw new ValidationError('No active workspace selected');
      }

      const org = await prisma.organization.findUnique({
        where: { id: req.user.organizationId },
        include: {
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, avatarUrl: true, createdAt: true },
              },
            },
            orderBy: { joinedAt: 'asc' },
          },
          invitations: {
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!org) {
        throw new NotFoundError('Workspace');
      }

      const now = new Date();

      // Normalize active members roster
      const activeMembers = org.members.map((m) => {
        const isOwner = m.role === 'OWNER';
        const displayRole = isOwner ? 'Admin' : m.role.charAt(0).toUpperCase() + m.role.slice(1).toLowerCase();
        return {
          id: m.id,
          userId: m.userId,
          name: m.user.name,
          email: m.user.email,
          avatarUrl: m.user.avatarUrl,
          role: displayRole,
          rawRole: m.role,
          isOwner,
          status: 'Active',
          joinedAt: m.joinedAt,
        };
      });

      // Normalize pending invitations
      const pendingInvitations = org.invitations.map((inv) => {
        const isExpired = inv.expiresAt < now;
        const displayRole = inv.role.charAt(0).toUpperCase() + inv.role.slice(1).toLowerCase();
        return {
          id: inv.id,
          email: inv.email,
          role: displayRole,
          rawRole: inv.role,
          status: isExpired ? 'Expired' : 'Pending',
          expiresAt: inv.expiresAt,
          createdAt: inv.createdAt,
        };
      });

      res.json({
        success: true,
        data: {
          organization: {
            id: org.id,
            name: org.name,
            slug: org.slug,
            plan: org.plan,
          },
          currentUserRole: req.user.role || 'VIEWER',
          members: activeMembers,
          invitations: pendingInvitations,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 2. Invite a teammate (Admins only)
   * Generates secure code, stores only hash, 7-day expiration, bound to email.
   * If email is active member, updates role (keeping owner fixed).
   * If pending invitation exists, regenerates code.
   */
  async inviteTeammate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user?.role !== 'ADMIN') {
        throw new AuthorizationError('Only workspace Admins can invite teammates or update roles');
      }
      if (!req.user?.organizationId) {
        throw new ValidationError('No active workspace selected');
      }

      const { email, role = 'EDITOR' } = req.body;
      if (!email || !email.trim()) {
        throw new ValidationError('Teammate email is required');
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const normalizedEmail = email.trim().toLowerCase();
      if (!emailRegex.test(normalizedEmail)) {
        throw new ValidationError('Please provide a valid email address');
      }

      const allowedRoles = ['ADMIN', 'EDITOR', 'WRITER', 'VIEWER'];
      const targetRole = String(role).toUpperCase();
      if (!allowedRoles.includes(targetRole)) {
        throw new ValidationError(`Invalid role. Must be one of: ${allowedRoles.join(', ')}`);
      }

      // Check if email already belongs to an active member in this workspace
      const existingMember = await prisma.organizationMember.findFirst({
        where: {
          organizationId: req.user.organizationId,
          user: { email: normalizedEmail },
        },
        include: { user: true },
      });

      if (existingMember) {
        // Keep workspace owner's Admin role fixed
        if (existingMember.role === 'OWNER') {
          throw new ValidationError("The workspace owner's Admin role is fixed and cannot be changed");
        }

        // Update active member's role
        await prisma.organizationMember.update({
          where: { id: existingMember.id },
          data: { role: targetRole },
        });

        res.json({
          success: true,
          data: {
            isRoleUpdate: true,
            email: normalizedEmail,
            role: targetRole,
            message: `Updated ${existingMember.user.name}'s role to ${targetRole}`,
          },
        });
        return;
      }

      // Generate cryptographically secure random invitation code
      // Format: INV-XXXX-XXXX-XXXX
      const randomSegment1 = crypto.randomBytes(2).toString('hex').toUpperCase();
      const randomSegment2 = crypto.randomBytes(2).toString('hex').toUpperCase();
      const randomSegment3 = crypto.randomBytes(2).toString('hex').toUpperCase();
      const rawCode = `INV-${randomSegment1}-${randomSegment2}-${randomSegment3}`;

      // Store only its SHA-256 hash
      const codeHash = crypto.createHash('sha256').update(rawCode).digest('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Check if pending invitation exists for this email
      const existingInvite = await prisma.workspaceInvitation.findUnique({
        where: {
          organizationId_email: {
            organizationId: req.user.organizationId,
            email: normalizedEmail,
          },
        },
      });

      if (existingInvite) {
        // Resending replaces the old code and resets 7-day expiration
        await prisma.workspaceInvitation.update({
          where: { id: existingInvite.id },
          data: {
            codeHash,
            expiresAt,
            role: targetRole,
            status: 'PENDING',
            invitedById: req.user.id,
          },
        });

        res.json({
          success: true,
          data: {
            isResend: true,
            invitationCode: rawCode,
            email: normalizedEmail,
            role: targetRole,
            expiresAt,
            message: `Replaced invitation with a fresh 7-day code for ${normalizedEmail}`,
          },
        });
        return;
      }

      // Create new pending invitation
      await prisma.workspaceInvitation.create({
        data: {
          organizationId: req.user.organizationId,
          email: normalizedEmail,
          role: targetRole,
          codeHash,
          expiresAt,
          status: 'PENDING',
          invitedById: req.user.id,
        },
      });

      res.status(201).json({
        success: true,
        data: {
          isResend: false,
          invitationCode: rawCode,
          email: normalizedEmail,
          role: targetRole,
          expiresAt,
          message: `Invitation code generated for ${normalizedEmail}`,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update active member role (Admins only)
   */
  async updateMemberRole(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user?.role !== 'ADMIN') {
        throw new AuthorizationError('Only workspace Admins can update member roles');
      }

      const { id } = req.params;
      const { role } = req.body;

      const allowedRoles = ['ADMIN', 'EDITOR', 'WRITER', 'VIEWER'];
      const targetRole = String(role).toUpperCase();
      if (!allowedRoles.includes(targetRole)) {
        throw new ValidationError(`Invalid role. Must be one of: ${allowedRoles.join(', ')}`);
      }

      const member = await prisma.organizationMember.findUnique({
        where: { id },
        include: { user: true },
      });

      if (!member || member.organizationId !== req.user.organizationId) {
        throw new NotFoundError('Member');
      }

      if (member.role === 'OWNER') {
        throw new ValidationError("Workspace owner's Admin role is fixed and cannot be changed");
      }

      const updated = await prisma.organizationMember.update({
        where: { id: member.id },
        data: { role: targetRole },
        include: { user: true },
      });

      res.json({
        success: true,
        data: {
          id: updated.id,
          name: updated.user.name,
          email: updated.user.email,
          role: targetRole,
          message: `Role updated to ${targetRole}`,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Remove member from workspace (Admins only)
   */
  async removeMember(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user?.role !== 'ADMIN') {
        throw new AuthorizationError('Only workspace Admins can remove members');
      }

      const { id } = req.params;
      const member = await prisma.organizationMember.findUnique({ where: { id } });

      if (!member || member.organizationId !== req.user.organizationId) {
        throw new NotFoundError('Member');
      }

      if (member.role === 'OWNER') {
        throw new ValidationError('The workspace owner cannot be removed');
      }

      if (member.userId === req.user.id) {
        throw new ValidationError('You cannot remove yourself from the workspace');
      }

      await prisma.organizationMember.delete({ where: { id: member.id } });

      res.json({
        success: true,
        data: { message: 'Member removed from workspace' },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Revoke pending invitation (Admins only)
   */
  async revokeInvitation(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (req.user?.role !== 'ADMIN') {
        throw new AuthorizationError('Only workspace Admins can revoke invitations');
      }

      const { id } = req.params;
      const invitation = await prisma.workspaceInvitation.findUnique({ where: { id } });

      if (!invitation || invitation.organizationId !== req.user.organizationId) {
        throw new NotFoundError('Invitation');
      }

      await prisma.workspaceInvitation.delete({ where: { id: invitation.id } });

      res.json({
        success: true,
        data: { message: 'Invitation revoked successfully' },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 3. Switch or Join: List accessible workspaces for the signed-in user
   */
  async listWorkspaces(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AuthorizationError('Authentication required');
      }

      const memberships = await prisma.organizationMember.findMany({
        where: { userId: req.user.id },
        include: {
          organization: {
            include: {
              _count: {
                select: { members: true, brands: true },
              },
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
      });

      const workspaces = memberships.map((m) => {
        const isOwner = m.role === 'OWNER';
        const displayRole = isOwner ? 'Admin' : m.role.charAt(0).toUpperCase() + m.role.slice(1).toLowerCase();
        return {
          id: m.organization.id,
          name: m.organization.name,
          slug: m.organization.slug,
          role: displayRole,
          rawRole: m.role,
          isOwner,
          isCurrent: m.organization.id === req.user?.organizationId,
          memberCount: m.organization._count.members,
          brandCount: m.organization._count.brands,
          joinedAt: m.joinedAt,
        };
      });

      res.json({
        success: true,
        data: {
          workspaces,
          currentWorkspaceId: req.user.organizationId,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 3. Switch workspace
   */
  async switchWorkspace(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AuthorizationError('Authentication required');
      }

      const { organizationId } = req.body;
      if (!organizationId) {
        throw new ValidationError('Workspace ID is required');
      }

      const membership = await prisma.organizationMember.findUnique({
        where: {
          userId_organizationId: {
            userId: req.user.id,
            organizationId,
          },
        },
        include: {
          organization: {
            include: { brands: { where: { isActive: true }, take: 1 } },
          },
        },
      });

      if (!membership) {
        throw new AuthorizationError('You do not have access to this workspace');
      }

      // Generate new token with active organizationId
      const token = jwt.sign(
        { id: req.user.id, email: req.user.email, organizationId: membership.organizationId },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN as any }
      );

      res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });

      res.json({
        success: true,
        data: {
          token,
          organization: membership.organization,
          brand: membership.organization.brands[0] || null,
          role: membership.role === 'OWNER' ? 'ADMIN' : membership.role,
          message: `Switched to ${membership.organization.name}`,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * 3. Join a workspace using an invitation code
   * Requires signed-in email to match invited email.
   * Marks member Active, invalidates code, and switches user into workspace.
   */
  async joinWorkspace(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AuthorizationError('Authentication required');
      }

      const { code } = req.body;
      if (!code || !code.trim()) {
        throw new ValidationError('Invitation code is required');
      }

      // Hash the provided code to match stored codeHash
      const codeHash = crypto.createHash('sha256').update(code.trim()).digest('hex');

      const invitation = await prisma.workspaceInvitation.findFirst({
        where: {
          codeHash,
          status: 'PENDING',
        },
        include: {
          organization: {
            include: { brands: { where: { isActive: true }, take: 1 } },
          },
        },
      });

      if (!invitation) {
        throw new NotFoundError('Invalid invitation code. Please check the code and try again.');
      }

      // Check if expired
      if (invitation.expiresAt < new Date()) {
        await prisma.workspaceInvitation.update({
          where: { id: invitation.id },
          data: { status: 'EXPIRED' },
        });
        throw new ValidationError('This invitation code has expired (codes expire after 7 days)');
      }

      // Require signed-in email to match invited email
      const userEmail = req.user.email.toLowerCase().trim();
      const invitedEmail = invitation.email.toLowerCase().trim();
      if (userEmail !== invitedEmail) {
        throw new ValidationError(
          `This invitation was issued to ${invitation.email}. You are currently signed in as ${req.user.email}.`
        );
      }

      // Execute redemption: Add or update OrganizationMember, mark invitation ACTIVE
      await prisma.$transaction(async (tx) => {
        const existingMember = await tx.organizationMember.findUnique({
          where: {
            userId_organizationId: {
              userId: req.user!.id,
              organizationId: invitation.organizationId,
            },
          },
        });

        if (existingMember) {
          if (existingMember.role !== 'OWNER') {
            await tx.organizationMember.update({
              where: { id: existingMember.id },
              data: { role: invitation.role },
            });
          }
        } else {
          await tx.organizationMember.create({
            data: {
              userId: req.user!.id,
              organizationId: invitation.organizationId,
              role: invitation.role,
            },
          });
        }

        // Invalidate the code
        await tx.workspaceInvitation.update({
          where: { id: invitation.id },
          data: { status: 'ACTIVE' },
        });
      });

      // Automatically switch user into the joined workspace
      const token = jwt.sign(
        { id: req.user.id, email: req.user.email, organizationId: invitation.organizationId },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN as any }
      );

      res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });

      res.json({
        success: true,
        data: {
          token,
          organization: invitation.organization,
          brand: invitation.organization.brands[0] || null,
          role: invitation.role,
          message: `Successfully joined ${invitation.organization.name} as ${invitation.role}!`,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const teamController = new TeamController();
