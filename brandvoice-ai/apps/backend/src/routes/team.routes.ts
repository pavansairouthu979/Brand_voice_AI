import { Router } from 'express';
import { teamController } from '../controllers/team.controller';
import { authenticate } from '../middleware/auth';

const router: Router = Router();

// Section 1: Members Roster
router.get('/', authenticate, (req, res, next) => teamController.getMembers(req, res, next));
router.put('/members/:id/role', authenticate, (req, res, next) => teamController.updateMemberRole(req, res, next));
router.delete('/members/:id', authenticate, (req, res, next) => teamController.removeMember(req, res, next));

// Section 2: Invite Teammate
router.post('/invite', authenticate, (req, res, next) => teamController.inviteTeammate(req, res, next));
router.delete('/invitations/:id', authenticate, (req, res, next) => teamController.revokeInvitation(req, res, next));

// Section 3: Switch or Join Workspace
router.get('/workspaces', authenticate, (req, res, next) => teamController.listWorkspaces(req, res, next));
router.post('/switch-workspace', authenticate, (req, res, next) => teamController.switchWorkspace(req, res, next));
router.post('/join', authenticate, (req, res, next) => teamController.joinWorkspace(req, res, next));

export default router;
