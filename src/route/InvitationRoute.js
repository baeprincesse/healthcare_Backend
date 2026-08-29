import express from "express";

import {
  createInvitation,
  acceptInvitation,
} from "../controllers/InvitationController.js";

const router = express.Router();

router.post("/create", createInvitation);

router.post("/accept", acceptInvitation);

export default router;