---
title: "Plantlet Finishing Chambers"
summary: "Modular controlled-environment chambers that help delicate tissue-cultured plantlets survive the jump from sterile jars to a real greenhouse."
period: "2021-2022"
order: 3
featured: true
tags:
  - biotech
  - automation
  - controls
  - process
cover: "../../assets/projects/plantlet-chambers.webp"
coverAlt: "Clear plantlet finishing chambers on a wire rack, with fans, tubing, and control hardware attached"
coverCaption: "The chamber build: plantlets, ventilation, tubing, and control hardware together on the production rack."
gallery:
  - src: "../../assets/projects/plantlet-room.webp"
    alt: "A room with rows of clear plant chambers on benches beneath strip lighting"
    caption: "The wider setup, with chambers arranged on benches under strip lights."
  - src: "../../assets/projects/plantlet-roots.webp"
    alt: "Side view through a clear chamber showing plantlets held in propagation plugs"
    caption: "Plantlets rooting into propagation plugs inside a chamber."
links: []
---

## Leaving the sterile jar

Plants raised in tissue culture have an easy life at first: sterile vessels, sugar in the media, and near-100% humidity. Moving them out into a real greenhouse where they have to regulate water loss and photosynthesize on their own is where a lot of good batches stumble.

I built these chambers to smooth out that handoff. Humidity, irrigation, and airflow all needed tight control, and just as importantly, every run needed proper logging so when a batch came out strong we actually knew why and could repeat it.

## What’s inside

- Custom KiCad circuit boards running ESP8266 controllers and C++ firmware.
- Automated controls for humidity, irrigation, and ventilation.
- Continuous temperature, humidity, and CO₂ monitoring.
- InfluxDB and Grafana running in Docker on Linux to record and inspect every batch.

The setup started on a single rack and grew into a modular design that worked for both small R&D trials and multi-bench production rooms, including coordinating domestic and offshore manufacturing so the units could be deployed beyond one-off prototypes.
