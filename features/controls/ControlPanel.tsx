"use client";

import { useEffect, useRef, useState } from "react";

import {
  Palette,
  Volume2,
} from "lucide-react";

const PerformanceModeIcon = ({ size = 24, className = "" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* Tachometer / Gauge Outer Arch */}
    <path d="M3 14A9 9 0 0 1 19.5 7.5" />

    {/* Gauge Needle pointing towards high performance (top-right) */}
    <line x1="12" y1="14" x2="17" y2="9" />
    <circle cx="12" cy="14" r="1" fill="currentColor" />

    {/* Lightning bolt inside the gauge */}
    <path d="M11 14h3l-3.5 5.5v-3.5H8l3.5-5.5v3.5Z" />
  </svg>
);

import JoystickController, {
  type JoystickDirection,
} from "@/features/controls/JoystickController";
import ColorWheelModal from "@/components/ColorWheelModal";

import { useBleControls } from "@/context/BleContext";
import { bleErrorMessage } from "@/lib/ble/errors";
import { RideStage, setRideMotion } from "@/components/ride/RideStage";
import ride from "@/components/ride/RideControls.module.css";
import { useMockRide } from "@/components/ride/useMockRide";
import { useRidePreview } from "@/features/controls/DeveloperSlots";
import { Card, StatusPill } from "@/components/ui/primitives";

type AlertToast = {
  id: number;
  message: string;
  tone: "warning" | "danger";
};

export default function ControlPanel() {
  const { status, setLedColor: sendLedColor, honk, rideState, steer, releaseSteering } = useBleControls();

  const [colorWheelOpen, setColorWheelOpen] = useState(false);
  const [ledColor, setLedColor] = useState<{ r: number; g: number; b: number } | null>(null);
  const [alertToast, setAlertToast] = useState<AlertToast | null>(null);
  const [performanceMode, setPerformanceMode] = useState(false);

  const previousAlerts = useRef({
    sudden: false,
    pit: false,
  });

  const rideStage = useRef<HTMLDivElement>(null);

  const isConnected = status === "connected";
  // Development preview only (always off in production): controls animate ELXIE on screen and never reach the robot.
  const ridePreview = useRidePreview();
  const previewControls = !isConnected && ridePreview.unlocked;
  const productDriving = isConnected && rideState.driving;
  const hardwareControls = productDriving;
  const controlsLive = hardwareControls || previewControls;
  const steering = useRef(false);
  const mock = useMockRide(!isConnected && ridePreview.mock, (dx, dy) => {
    if (!steering.current) setRideMotion(rideStage.current, dx, dy);
  });
  const sensors = productDriving && !rideState.stale ? rideState.sensors : null;
  const sudden = !!sensors?.motionValid && sensors.suddenMotion;
  useEffect(() => {
    {
      steering.current = false;
      setRideMotion(rideStage.current);
    }
  }, [rideState.reset]);

  useEffect(() => {
    const pit = false;

    if (sudden && !previousAlerts.current.sudden) {
      setAlertToast({
        id: Date.now(),
        message: "Sudden motion detected",
        tone: "warning",
      });
    } else if (pit && !previousAlerts.current.pit) {
      setAlertToast({
        id: Date.now(),
        message: "Pit detected ahead",
        tone: "danger",
      });
    }

    previousAlerts.current = { sudden, pit };
  }, [sudden]);

  useEffect(() => {
    if (!alertToast) return;

    const timeoutId = window.setTimeout(() => {
      setAlertToast((current) =>
        current?.id === alertToast.id ? null : current,
      );
    }, 3_000);

    return () => window.clearTimeout(timeoutId);
  }, [alertToast]);

  const handleJoystickDirection = ({ dx, dy }: JoystickDirection) => {
    if (!controlsLive) return;
    steering.current = Math.abs(dx) >= 0.08 || Math.abs(dy) >= 0.08;
    setRideMotion(rideStage.current, dx, dy);
    if (!hardwareControls) return;

    const magnitude = performanceMode ? 0.9 : 0.6;
    if (steering.current) steer(dx * magnitude, dy * magnitude);
    else steer(0, 0);
  };

  const handleJoystickRelease = () => {
    steering.current = false;
    setRideMotion(rideStage.current);
    if (hardwareControls) releaseSteering();
  };

  const sendRgb = (r: number, g: number, b: number) => {
    setLedColor({ r, g, b });
    if (!hardwareControls) return;
    void sendLedColor(r, g, b).catch((error: unknown) => {
      setAlertToast({ id: Date.now(), message: bleErrorMessage(error, "feedback"), tone: "warning" });
    });
  };

  const togglePerfomanceMode = () => {
    setPerformanceMode((active) => !active);
  };

  const sendHonk = () => {
    if (!hardwareControls) return;
    void honk().catch((error: unknown) => {
      setAlertToast({ id: Date.now(), message: bleErrorMessage(error, "feedback"), tone: "warning" });
    });
  };

  const ledHex = ledColor
    ? `#${[ledColor.r, ledColor.g, ledColor.b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")}`
    : null;


  {
    const frontSensors = [
      ["Front left", mock?.frontLeft ?? sensors?.obstacleFrontLeft],
      ["Front right", mock?.frontRight ?? sensors?.obstacleFrontRight],
    ] as const;
    const readingsLive = mock !== null || sensors !== null;
    const motionAvailable = sensors?.motionValid;
    const showSudden = mock?.suddenMotion ?? !!(isConnected && motionAvailable && sudden);
    const showPit = false;
    const headingValue = mock?.heading ?? (sensors?.headingValid ? sensors.headingDeg : null);
    const frontDistance = mock?.distance ?? (sensors?.distanceValid && sensors.distanceMm != null ? sensors.distanceMm / 10 : null);
    const preview = previewControls || mock !== null;
    const reading = (detected: boolean | undefined) =>
      !readingsLive ? "—" : detected == null ? "Waiting" : detected ? "Obstacle" : "Clear";
    const connectedLabel = productDriving ? "App control" : rideState.owner === "remote" ? "Remote control" : "Connected";
    const lightsEnabled = controlsLive && rideState.capabilities.includes("feedback.led");
    const honkEnabled = controlsLive && rideState.capabilities.includes("feedback.honk");

    return <section className={ride.ride} aria-label="Free ride robot controls">
      <Card className={`elxie-stack ${ride.card}`}>
        <div className="elxie-modal-heading">
          <h2 className="elxie-section-title">Steering</h2>
          <StatusPill tone={isConnected ? "success" : preview ? "info" : "neutral"}>{isConnected ? connectedLabel : preview ? "Preview" : "Offline"}</StatusPill>
        </div>
        {(rideState.error || alertToast) && <p role="alert">{rideState.error ?? alertToast?.message}</p>}
        <div className={ride.body}>
          <div className={`elxie-stack ${ride.view}`}>
            <div className={ride.screen}>
              <RideStage ref={rideStage} live={isConnected || preview} sudden={showSudden} pit={showPit} />
              <dl className={ride.sensors} aria-label="Front obstacle sensors" aria-live="polite" aria-atomic="true">
                {frontSensors.map(([label, detected]) => (
                  <div key={label} data-detected={(readingsLive && detected === true) || undefined}>
                    <dt>
                      <svg className={ride.waves} viewBox="0 0 44 44" aria-hidden="true"
                        fill="none" strokeWidth="5" strokeLinecap="round">
                        <g transform="translate(46 46) rotate(-45)">
                          <path d="M-9 -15.6 A18 18 0 0 1 9 -15.6" />
                          <path d="M-16 -25.4 A30 30 0 0 1 16 -25.4" />
                          <path d="M-23 -35.1 A42 42 0 0 1 23 -35.1" />
                        </g>
                      </svg>
                      <span>{label}</span>
                    </dt>
                    <dd>{reading(detected)}</dd>
                  </div>
                ))}
              </dl>
              <dl className={ride.readings} aria-label="Robot readings">
                <div><dt>Heading</dt><dd>{headingValue != null ? Math.round(headingValue) + "°" : "—"}</dd></div>
                <div><dt>Distance</dt><dd>{frontDistance == null ? "—" : frontDistance + " cm"}</dd></div>
              </dl>
            </div>
            <dl className="elxie-caption" aria-label="Motion and touch readings">
              <div><dt>Sudden motion</dt><dd>{mock ? (mock.suddenMotion ? "Detected" : "None")
                : sensors?.motionValid ? (sensors.suddenMotion ? "Detected" : "None") : "—"}</dd></div>
              <div><dt>Touch</dt><dd>{sensors ? (sensors.touchActive ? "Active" : "Inactive") : "—"}</dd></div>
            </dl>
            {isConnected && !productDriving &&
              <p className="elxie-caption">Use the robot’s remote to drive. App sensor readings are available during app control.</p>}
            {productDriving && rideState.stale && <p className="elxie-caption">Sensor readings are stale.</p>}
            {preview && <p className="elxie-caption">Preview only</p>}
          </div>
          <div className={ride.drive}>
            {<div className={ride.actions}>
              <button type="button" className={`${ride.action} ${ride.lights}`} disabled={!lightsEnabled} onClick={() => setColorWheelOpen(true)}
                aria-label={ledHex ? `Lights, ${ledHex.toUpperCase()}` : undefined}>
                <span className={ride.icon} style={ledHex ? { "--led": ledHex } as React.CSSProperties : undefined} data-led={ledHex ? true : undefined}><Palette aria-hidden="true" /></span>Lights
              </button>
              <button type="button" className={`${ride.action} ${ride.honk}`} disabled={!honkEnabled} onClick={sendHonk}>
                <span className={ride.icon}><Volume2 aria-hidden="true" /></span>Honk
              </button>
            </div>}
            {<JoystickController key={rideState.reset} appearance="companion" disabled={!controlsLive} onDirectionChange={handleJoystickDirection} onRelease={handleJoystickRelease} />}
            {<div className={ride.actions}>
              <button type="button" className={`${ride.action} ${ride.turbo}`} disabled={!controlsLive} aria-pressed={performanceMode} aria-label="Turbo, performance mode" onClick={togglePerfomanceMode}>
                <span className={ride.icon}><PerformanceModeIcon size={22} /></span>Turbo
              </button>
            </div>}
          </div>
        </div>
      </Card>
      {lightsEnabled && colorWheelOpen && <ColorWheelModal onClose={() => setColorWheelOpen(false)} sendRgb={sendRgb} />}
    </section>;
  }

}
