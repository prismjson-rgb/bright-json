"use client";

import dynamic from "next/dynamic";

export const PilotConverterWidget = dynamic(() =>
  import("./InlinePilotConverter").then((module) => module.InlinePilotConverter)
);
