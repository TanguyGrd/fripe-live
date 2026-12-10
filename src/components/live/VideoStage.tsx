"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { CameraOff, Mic, MicOff, SwitchCamera, Volume2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type VideoStageHandle = {
  /** Capture l'image actuelle de la caméra du vendeur (photo d'article). */
  captureFrame: () => Promise<Blob | null>;
};

type Props = {
  liveId: string;
  role: "seller" | "viewer";
  isLive: boolean;
  sellerName: string;
  sellerAvatar: string | null;
  onViewerCount?: (count: number) => void;
  ref?: React.Ref<VideoStageHandle>;
};

type Mode = "loading" | "livekit" | "demo";
type Facing = "user" | "environment";

/**
 * Scène vidéo plein écran 9:16.
 * - LiveKit configuré : WebRTC faible latence (vendeur = publish, spectateur = subscribe).
 * - Sinon MODE DÉMO : le vendeur voit sa webcam locale, le spectateur voit une scène animée.
 */
export function VideoStage({ liveId, role, isLive, sellerName, sellerAvatar, onViewerCount, ref }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const roomRef = useRef<Room | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const viewerCountRef = useRef(onViewerCount);

  const [mode, setMode] = useState<Mode>("loading");
  const [hasVideo, setHasVideo] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [facing, setFacing] = useState<Facing>("user");

  const isSeller = role === "seller";
  const shouldConnect = isSeller || isLive;

  useEffect(() => {
    viewerCountRef.current = onViewerCount;
  });

  // 1) Choix du mode : jeton LiveKit ou démo
  useEffect(() => {
    if (!shouldConnect) return;
    let cancelled = false;
    let room: Room | null = null;

    (async () => {
      const res = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ liveId }),
      }).catch(() => null);
      const data = res?.ok ? ((await res.json()) as { mode: "livekit" | "demo"; url?: string; token?: string }) : null;
      if (cancelled) return;

      if (!data || data.mode === "demo" || !data.url || !data.token) {
        setMode("demo");
        return;
      }

      const { Room, RoomEvent, Track, VideoPresets } = await import("livekit-client");
      if (cancelled) return;
      room = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: { resolution: VideoPresets.h720.resolution, facingMode: "user" },
      });
      roomRef.current = room;

      const reportViewers = () => {
        if (room) viewerCountRef.current?.(Math.max(0, room.numParticipants - 1));
      };
      room
        .on(RoomEvent.TrackSubscribed, (track) => {
          if (track.kind === Track.Kind.Video && videoRef.current) {
            track.attach(videoRef.current);
            setHasVideo(true);
          }
          if (track.kind === Track.Kind.Audio && audioRef.current) track.attach(audioRef.current);
        })
        .on(RoomEvent.TrackUnsubscribed, (track) => {
          track.detach();
          if (track.kind === Track.Kind.Video) setHasVideo(false);
        })
        .on(RoomEvent.AudioPlaybackStatusChanged, () => setAudioBlocked(!room?.canPlaybackAudio))
        .on(RoomEvent.ParticipantConnected, reportViewers)
        .on(RoomEvent.ParticipantDisconnected, reportViewers);

      try {
        await room.connect(data.url, data.token);
        if (cancelled) return;
        setMode("livekit");
        reportViewers();
        if (isSeller) {
          const pub = await room.localParticipant.setCameraEnabled(true);
          await room.localParticipant.setMicrophoneEnabled(true);
          if (pub?.videoTrack && videoRef.current) {
            pub.videoTrack.attach(videoRef.current);
            setHasVideo(true);
          }
        } else {
          setAudioBlocked(!room.canPlaybackAudio);
        }
      } catch {
        if (!cancelled) {
          setCameraError("Connexion vidéo impossible. Vérifie ta connexion ou les autorisations caméra.");
          setMode("demo");
        }
      }
    })();

    return () => {
      cancelled = true;
      room?.disconnect();
      roomRef.current = null;
    };
  }, [liveId, isSeller, shouldConnect]);

  // 2) Mode démo vendeur : webcam locale
  useEffect(() => {
    if (mode !== "demo" || !isSeller) return;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing, aspectRatio: 9 / 16, height: { ideal: 1280 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        localStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setHasVideo(true);
        }
      })
      .catch(() => !cancelled && setCameraError("Autorise l'accès à la caméra pour démarrer ton live."));
    return () => {
      cancelled = true;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
  }, [mode, isSeller, facing]);

  const flipCamera = useCallback(async () => {
    const next: Facing = facing === "user" ? "environment" : "user";
    const room = roomRef.current;
    if (mode === "livekit" && room) {
      const { Track } = await import("livekit-client");
      const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
      await pub?.videoTrack?.restartTrack({ facingMode: next });
    }
    setFacing(next);
  }, [facing, mode]);

  const toggleMic = useCallback(async () => {
    const room = roomRef.current;
    if (room) await room.localParticipant.setMicrophoneEnabled(!micOn);
    setMicOn((v) => !v);
  }, [micOn]);

  useImperativeHandle(
    ref,
    () => ({
      captureFrame: async () => {
        const video = videoRef.current;
        if (!video || !video.videoWidth) return null;
        const canvas = document.createElement("canvas");
        // recadrage 4:5 centré, idéal pour la vignette d'article
        const w = video.videoWidth;
        const h = video.videoHeight;
        const cropW = Math.min(w, (h * 4) / 5);
        const cropH = (cropW * 5) / 4;
        canvas.width = 800;
        canvas.height = 1000;
        canvas.getContext("2d")?.drawImage(video, (w - cropW) / 2, (h - cropH) / 2, cropW, cropH, 0, 0, 800, 1000);
        return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
      },
    }),
    [],
  );

  const mirrored = isSeller && facing === "user";

  return (
    <div className="absolute inset-0 overflow-hidden bg-zinc-950">
      {/* Scène animée (spectateur en démo / en attente du flux) */}
      {(!hasVideo || (mode === "demo" && !isSeller)) && (
        <div className="absolute inset-0 flex flex-col items-center justify-start gap-4 pt-[34%] bg-[radial-gradient(120%_80%_at_50%_0%,#065f46_0%,#0b0b0c_55%)]">
          <div className="absolute inset-0 animate-[live-pulse_6s_ease-in-out_infinite] bg-[radial-gradient(60%_40%_at_70%_80%,rgba(110,231,183,0.18),transparent)]" />
          <Avatar className="size-24 ring-4 ring-mint/40">
            {sellerAvatar && <AvatarImage src={sellerAvatar} alt="" />}
            <AvatarFallback className="text-2xl">{sellerName.slice(0, 2)}</AvatarFallback>
          </Avatar>
          <p className="relative text-sm font-medium text-white/80">
            {mode === "loading"
              ? "Connexion au live…"
              : !isLive && !isSeller
                ? "Le live va bientôt commencer"
                : mode === "demo"
                  ? "Diffusion de démonstration"
                  : "En attente de la caméra du vendeur…"}
          </p>
        </div>
      )}

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isSeller}
        className={cn(
          "absolute inset-0 size-full object-cover transition-opacity duration-500",
          hasVideo && !(mode === "demo" && !isSeller) ? "opacity-100" : "opacity-0",
          mirrored && "-scale-x-100",
        )}
      />
      <audio ref={audioRef} autoPlay />

      {/* Dégradés de lisibilité haut/bas */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/60 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

      {cameraError && isSeller && (
        <div className="absolute inset-x-6 top-1/3 flex flex-col items-center gap-2 rounded-2xl bg-black/70 p-4 text-center text-sm text-white backdrop-blur">
          <CameraOff className="size-6 text-mint" />
          {cameraError}
        </div>
      )}

      {audioBlocked && !isSeller && (
        <button
          onClick={() => roomRef.current?.startAudio().then(() => setAudioBlocked(false))}
          className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black shadow-xl"
        >
          <Volume2 className="size-4" /> Activer le son
        </button>
      )}

      {isSeller && (
        <div className="absolute top-24 right-3 z-10 flex flex-col gap-2">
          <button
            onClick={flipCamera}
            aria-label="Changer de caméra"
            className="flex size-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
          >
            <SwitchCamera className="size-5" />
          </button>
          {mode === "livekit" && (
            <button
              onClick={toggleMic}
              aria-label={micOn ? "Couper le micro" : "Activer le micro"}
              className="flex size-10 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur"
            >
              {micOn ? <Mic className="size-5" /> : <MicOff className="size-5 text-live" />}
            </button>
          )}
        </div>
      )}

      {mode === "demo" && (
        <span className="absolute top-[4.5rem] left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-white/70 uppercase backdrop-blur">
          Mode démo · vidéo locale
        </span>
      )}
    </div>
  );
}
