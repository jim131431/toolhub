"use client";

import { useEffect } from "react";
import { mountHub } from "../src/main.js";

export default function HomePage() {
  useEffect(() => {
    mountHub();
  }, []);

  return <div id="app" />;
}
