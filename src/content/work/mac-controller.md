---
title: "MAC: Modular Agriculture Controller"
summary: "A modular lighting and climate controller born from hacking cameras, testing plant fluorescence, and wrestling with the weird physics of LED grow rooms."
period: "Ongoing"
order: 2
featured: true
tags:
  - controls
  - embedded
  - HVAC
  - sensing
  - sensor-fusion
cover: "../../assets/projects/mac-telemetry.webp"
coverAlt: "Controller telemetry showing fan output, vapour pressure deficit, light output, and plant temperature over time"
coverCaption: "A control run in Grafana: fan output and vapour pressure deficit above; lighting and canopy temperature below."
links: []
---

## Starting with hacked cameras

MAC started with cameras, not climate controllers. I was playing around with remote sensing using modified Nikons, Parrot cameras, and a DIY conversion where I pulled the infrared-cut filter out of a camera and swapped in a gel filter.

From there I used OpenCV and PlantCV for image analysis in plant-science and tissue-culture work, and built a small setup to photograph whole-plant fluorescence under specific lighting.

## Letting the plants talk back

All that imaging led to a fun control question: instead of blasting a crop with a rigid lighting schedule, could live measurements of the canopy drive the lights directly?

The idea was straightforward: push the light up when the plants and room conditions are in a good zone, and dial it back when the plants start showing stress. I was especially curious about whether an infrared canopy-temperature sensor could give a clean, cheap signal for that feedback loop.

## The LED reheat quirk

Once I started looking closely at real rooms, lighting turned out to be only half the puzzle. Because LEDs dump far less radiant heat into a room than old high-pressure sodium lamps, running dehumidifiers often overcools the space. That got me into reheat—deliberately putting heat back into the room while pulling moisture out—which meant heating, cooling, ventilation, and lighting all needed to be coordinated together instead of fighting each other on separate thermostats.

## Building the hardware

I designed custom ESP32 circuit boards in KiCad to tie sensors and room equipment together, with InfluxDB logging the measurements and Grafana plotting room conditions right alongside the control outputs.

MAC is still an ongoing side project. Humid rooms are rough on electronics, so long-term durability and easy maintenance shape the boards and firmware just as much as the control loops do.
