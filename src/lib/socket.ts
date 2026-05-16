import { Server } from "socket.io";
import type { Server as HttpServer } from "http";
import db from "./healdb";
import { logger } from "./logger";

let io: Server | null = null;

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: { origin: "*", methods: ["GET", "POST"] },
    path: "/api/socket.io",
  });

  io.on("connection", (socket) => {
    logger.info({ socketId: socket.id }, "Socket connected");

    socket.on("join-tracking", (sessionId: string) => {
      socket.join(`track-${sessionId}`);
      logger.info({ sessionId, socketId: socket.id }, "Joined tracking room");
    });

    socket.on("update-status", async (data: { sessionId: string; status: string; patientName?: string }) => {
      try {
        const now = new Date().toISOString();

        const { error: updateErr } = await db
          .from("tracking_sessions")
          .update({ status: data.status, updated_at: now })
          .eq("id", data.sessionId);
        if (updateErr) throw updateErr;

        const { error: insertErr } = await db
          .from("tracking_events")
          .insert({ session_id: data.sessionId, status: data.status });
        if (insertErr) throw insertErr;

        io!.to(`track-${data.sessionId}`).emit("status-update", {
          status: data.status,
          updatedAt: now,
          patientName: data.patientName,
        });
        logger.info({ sessionId: data.sessionId, status: data.status }, "Status updated via socket");
      } catch (err) {
        logger.error({ err }, "Error updating tracking status");
      }
    });

    socket.on("disconnect", () => {
      logger.info({ socketId: socket.id }, "Socket disconnected");
    });
  });

  return io;
}

export function getIO(): Server {
  if (!io) throw new Error("Socket.io not initialized");
  return io;
}
