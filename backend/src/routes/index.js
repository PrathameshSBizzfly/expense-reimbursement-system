import { Router } from 'express';
import * as admin from '../controllers/admin.controller.js';
import * as auth from '../controllers/auth.controller.js';
import * as claims from '../controllers/claim.controller.js';
import * as invitation from '../controllers/invitation.controller.js';
import * as manager from '../controllers/manager.controller.js';
import * as notification from '../controllers/notification.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { invitationLimiter, loginLimiter, resendInvitationLimiter } from '../middleware/rateLimiters.js';
import { uploadReceipt } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validators/auth.validators.js';
import { claimBodySchema, claimListQuery, receiptQuery, reviewBodySchema } from '../validators/claim.validators.js';
import { idParam } from '../validators/common.js';
import { acceptInvitationSchema, listInvitationsQuery, validateInvitationSchema } from '../validators/invitation.validators.js';
import { listNotificationsQuery } from '../validators/notification.validators.js';
import { createUserSchema, listUsersQuery, updateUserSchema } from '../validators/user.validators.js';

const router = Router();

/* ---------- Auth ---------- */
const authRouter = Router();
authRouter.post('/login', loginLimiter, validate({ body: loginSchema }), auth.login);
authRouter.post('/logout', auth.logout);
authRouter.get('/me', authenticate, auth.me);
router.use('/auth', authRouter);

/* ---------- Invitations: public endpoints for the invited user (rate limited) ---------- */
const invitationRouter = Router();
invitationRouter.use(invitationLimiter);
// POST (not GET) so the token never ends up in URLs, logs or browser history of the API.
invitationRouter.post('/validate', validate({ body: validateInvitationSchema }), invitation.validate);
invitationRouter.post('/accept', validate({ body: acceptInvitationSchema }), invitation.accept);
router.use('/invitations', invitationRouter);

/* ---------- Notifications (any logged-in user; always scoped to req.user) ---------- */
const notificationRouter = Router();
notificationRouter.use(authenticate);
notificationRouter.get('/', validate({ query: listNotificationsQuery }), notification.list);
notificationRouter.get('/unread-count', notification.unreadCount);
notificationRouter.patch('/mark-all-read', notification.markAllRead);
notificationRouter.patch('/:id/read', validate({ params: idParam }), notification.markRead);
notificationRouter.delete('/:id', validate({ params: idParam }), notification.remove);
router.use('/notifications', notificationRouter);

/* ---------- Admin (ADMIN only) ---------- */
const adminRouter = Router();
adminRouter.use(authenticate, authorize('ADMIN'));
adminRouter.get('/dashboard', admin.dashboard);
adminRouter.get('/users', validate({ query: listUsersQuery }), admin.listUsers);
adminRouter.post('/users', validate({ body: createUserSchema }), admin.createUser);
adminRouter.get('/users/:id', validate({ params: idParam }), admin.getUser);
adminRouter.put('/users/:id', validate({ params: idParam, body: updateUserSchema }), admin.updateUser);
adminRouter.delete('/users/:id', validate({ params: idParam }), admin.deleteUser);
adminRouter.post('/users/:id/resend-invitation', resendInvitationLimiter, validate({ params: idParam }), invitation.resend);
adminRouter.get('/invitations', validate({ query: listInvitationsQuery }), invitation.list);
adminRouter.get('/email/status', invitation.emailStatus);
adminRouter.get('/claims', validate({ query: claimListQuery }), admin.listClaims);
router.use('/admin', adminRouter);

/* ---------- Claims ---------- */
const claimRouter = Router();
claimRouter.use(authenticate);
claimRouter.post('/', authorize('EMPLOYEE'), uploadReceipt, validate({ body: claimBodySchema }), claims.createClaim);
claimRouter.get('/my', authorize('EMPLOYEE'), validate({ query: claimListQuery }), claims.myClaims);
// Shared by all roles; ownership / assignment is checked in the service.
claimRouter.get('/:id', validate({ params: idParam }), claims.getClaim);
claimRouter.get('/:id/receipt', validate({ params: idParam, query: receiptQuery }), claims.getReceipt);
claimRouter.put(
  '/:id',
  authorize('EMPLOYEE'),
  validate({ params: idParam }),
  uploadReceipt,
  validate({ body: claimBodySchema }),
  claims.updateClaim,
);
router.use('/claims', claimRouter);

/* ---------- Employee ---------- */
router.get('/employee/dashboard', authenticate, authorize('EMPLOYEE'), claims.employeeDashboard);

/* ---------- Manager (MANAGER only) ---------- */
const managerRouter = Router();
managerRouter.use(authenticate, authorize('MANAGER'));
managerRouter.get('/dashboard', manager.dashboard);
managerRouter.get('/claims', validate({ query: claimListQuery }), manager.listAssignedClaims);
managerRouter.get('/claims/:id', validate({ params: idParam }), manager.getAssignedClaim);
managerRouter.patch('/claims/:id/approve', validate({ params: idParam, body: reviewBodySchema }), manager.approveClaim);
managerRouter.patch('/claims/:id/reject', validate({ params: idParam, body: reviewBodySchema }), manager.rejectClaim);
managerRouter.get('/history', validate({ query: claimListQuery }), manager.history);
managerRouter.get('/team', manager.team);
router.use('/manager', managerRouter);

export default router;
