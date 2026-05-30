"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useUploadOrgLogo, useRemoveOrgLogo } from "@/hooks/mutations";
import "@/styles/screens/logoupload.css";

/* Organization logo upload control — ported from the Orbit "Logo Upload"
 * prototype. A single .logoup whose data-state drives which action block shows
 * (empty · drag · uploaded · uploading · error). Validates PNG/SVG ≤ 1 MB, shows
 * an object-URL preview while the real upload runs, then swaps to the stored URL.
 * Wires to useUploadOrgLogo / useRemoveOrgLogo. */

type State = "empty" | "drag" | "uploaded" | "uploading" | "error";

export function LogoUpload({
  orgId,
  orgInitial,
  currentLogoUrl,
}: {
  orgId: string;
  orgInitial: string;
  currentLogoUrl?: string | null;
}) {
  const uploadLogo = useUploadOrgLogo();
  const removeLogo = useRemoveOrgLogo();

  const [state, setState] = useState<State>(currentLogoUrl ? "uploaded" : "empty");
  const [imgSrc, setImgSrc] = useState<string | null>(currentLogoUrl ?? null);
  const [progress, setProgress] = useState(0);
  const [errMsg, setErrMsg] = useState("");
  const [fileMeta, setFileMeta] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const progTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const objURL = useRef<string | null>(null);
  const prevState = useRef<State>(currentLogoUrl ? "uploaded" : "empty");

  // Clean up the timer and any live object URL on unmount.
  useEffect(() => {
    return () => {
      if (progTimer.current) clearInterval(progTimer.current);
      if (objURL.current) URL.revokeObjectURL(objURL.current);
    };
  }, []);

  function fail(msg: string) {
    if (progTimer.current) clearInterval(progTimer.current);
    setErrMsg(msg);
    setState("error");
  }

  function startUpload(file: File) {
    if (file.size > 1024 * 1024) {
      fail("That file is over 1 MB. Try a smaller PNG or SVG.");
      return;
    }
    if (!/(png|svg)/i.test(file.type)) {
      fail("Unsupported format. Use a PNG or SVG.");
      return;
    }

    if (objURL.current) URL.revokeObjectURL(objURL.current);
    objURL.current = URL.createObjectURL(file);
    setImgSrc(objURL.current);
    setProgress(0);
    setState("uploading");

    const kb = Math.max(1, Math.round(file.size / 1024));

    let settled = false;
    void uploadLogo
      .mutateAsync({ orgId, file })
      .then((url) => {
        settled = true;
        if (progTimer.current) clearInterval(progTimer.current);
        if (objURL.current) {
          URL.revokeObjectURL(objURL.current);
          objURL.current = null;
        }
        setProgress(100);
        setImgSrc(url);
        setFileMeta(`${file.name} · ${kb} KB`);
        setState("uploaded");
      })
      .catch(() => {
        settled = true;
        fail("Upload failed. Please try again.");
      });

    // Animate the progress bar toward — but not past — completion while the
    // real upload runs; the mutation resolution snaps it to 100% and advances.
    let p = 0;
    if (progTimer.current) clearInterval(progTimer.current);
    progTimer.current = setInterval(() => {
      if (settled) return;
      p = Math.min(92, p + (8 + Math.random() * 16));
      setProgress(p);
    }, 180);
  }

  function openPicker() {
    fileInputRef.current?.click();
  }

  function onBoxClick() {
    if (state !== "uploading") openPicker();
  }

  function onBoxKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openPicker();
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) startUpload(file);
  }

  function onRemove() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    void removeLogo.mutateAsync({ orgId }).finally(() => {
      setImgSrc(null);
      setState("empty");
    });
  }

  function onCancel() {
    if (progTimer.current) clearInterval(progTimer.current);
    setState("empty");
  }

  function onDragEnterOver(e: React.DragEvent) {
    e.preventDefault();
    if (state === "uploading") return;
    if (state !== "drag") prevState.current = state;
    setState("drag");
  }

  function onDragLeave(e: React.DragEvent) {
    e.preventDefault();
    if (state === "drag") setState(prevState.current);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) startUpload(f);
    else setState(prevState.current);
  }

  return (
    <div className="logoup" data-state={state}>
      <div
        className="logoup-box"
        tabIndex={0}
        role="button"
        aria-label="Upload organization logo"
        onClick={onBoxClick}
        onKeyDown={onBoxKeyDown}
        onDragEnter={onDragEnterOver}
        onDragOver={onDragEnterOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <span className="lb-initial">{orgInitial}</span>
        <span className="lb-drop">
          <Icon name="image-plus" size={23} />
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="lb-img" alt="Organization logo preview" src={imgSrc ?? undefined} />
        <span className="lb-prog">
          <span className="bar" style={{ width: `${progress}%` }}></span>
        </span>
      </div>

      <div className="logoup-actions">
        <div className="act-empty">
          <button className="btn btn-secondary sm logoup-pick" type="button" onClick={openPicker}>
            <Icon name="upload" />
            Upload logo
          </button>
          <div className="logoup-hint">PNG or SVG, square, up to 1 MB</div>
        </div>

        <div className="act-drag">
          <div className="logoup-droptext">
            <Icon name="download" size={15} />
            Drop to upload
          </div>
          <div className="logoup-hint">Release to set it as your workspace logo</div>
        </div>

        <div className="act-uploaded">
          <div className="logoup-row">
            <button className="btn btn-secondary sm logoup-pick" type="button" onClick={openPicker}>
              <Icon name="refresh-cw" />
              Replace
            </button>
            <button className="btn btn-ghost sm logoup-remove" type="button" onClick={onRemove}>
              <Icon name="trash-2" />
              Remove
            </button>
          </div>
          <div className="logoup-file">
            <Icon name="file-image" size={13} />
            <span className="fname">{fileMeta}</span>
          </div>
        </div>

        <div className="act-uploading">
          <div className="logoup-busy">
            <span className="lb-spin"></span>
            Uploading
            <span className="pct">{" "}{Math.round(progress)}%</span>
          </div>
          <button className="btn btn-ghost sm logoup-cancel" type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>

        <div className="act-error">
          <div className="logoup-row">
            <button className="btn btn-secondary sm logoup-pick" type="button" onClick={openPicker}>
              <Icon name="upload" />
              Choose another
            </button>
          </div>
          <div className="logoup-err">
            <Icon name="alert-circle" size={14} />
            <span className="emsg">{errMsg}</span>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/svg+xml"
        hidden
        onChange={onFileChange}
      />
    </div>
  );
}
