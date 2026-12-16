---
title: "Prismatic"
summary: "Hand-soldered, Wi-Fi-programmable multi-channel LED arrays built at the University of Guelph to test how light spectra shape tissue-culture growth."
period: "2017-2019"
order: 5
featured: false
tags:
  - photobiology
  - embedded
  - hardware
  - research
cover: "../../assets/projects/prismatic-overview.webp"
coverAlt: "Original FinMax design sheet showing the Prismatic controller board, wired light array, and tissue-culture vessel"
coverCaption: "The original Prismatic V1 / FinMax design sheet from the project repository."
links:
  - label: "GitHub"
    href: "https://github.com/bigFin/Prismatic"
  - label: "Publication"
    href: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8566924/"
---

## Treating light like a lab reagent

I built Prismatic while working as a technician with the AMP Jones Lab and the Gosling Research Institute for Plant Preservation at the University of Guelph. We wanted to study how different light spectra change organ formation and regeneration in tissue culture, and off-the-shelf grow lights didn’t give us independent, repeatable channel control over individual vessels.

With Prismatic, each light module could run its own spectrum and schedule, so researchers could set up replicated trials side by side—including response-surface experiments using a central composite rotatable design to test interacting wavelengths without having to run every single combination by hand.

## Hardware and controls

I drew the circuit boards in Eagle, ordered PCBs from JLCPCB, and soldered them by hand in Guelph. Each board combined constant-current or constant-voltage LED drivers with C++ firmware on an ESP8266 NodeMCU. The microcontroller served a small web interface directly over Wi-Fi so anyone in the lab could program lighting schedules from a phone or laptop. Later V2 notes mapped out *Photon*, a nine-channel LED array sized for the WeVitro dogBox tissue-culture bioreactor.

I built the experimental lighting setup used in the linked 2021 *Frontiers in Plant Science* paper and helped write up the manuscript—one of the earliest projects where hardware, browser controls, and plant biology all landed on the same bench for me.
