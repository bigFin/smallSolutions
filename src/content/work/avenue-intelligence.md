---
title: "Avenue Intelligence"
summary: "Low-power LoRaWAN pedestrian sensors, custom PCBs, and the analytics stack behind them—counting 4–5 million people a month across Canada and the US."
period: "2023-Present"
order: 1
featured: true
tags:
  - embedded
  - analytics
  - operations
  - ML
cover: "../../assets/projects/avenue-dashboard.webp"
coverAlt: "Avenue Intelligence dashboard showing traffic totals, location comparisons, daily counts, and a deployment map, with location names masked"
coverCaption: "Avenue Intelligence’s analytics dashboard, with location names masked. Select the image to view it at full size."
links:
  - label: "Website"
    href: "https://avenueintelligence.com/"
---

I’m technical co-founder of Avenue Intelligence. The problem sounds simple on paper: count foot traffic outdoors without building a surveillance camera. In practice, the sensors have to run on batteries for a long stretch, survive Canadian winters, and send data out of spots with patchy radio coverage. Today the fleet routinely counts 4 to 5 million people a month and has logged hundreds of millions across Canada and the US.

## Hardware and firmware

We started on prototype dev boards and went through multiple custom PCB revisions to get the cost, thermals, and reliability right. A big part of that work was isolating the LoRaWAN radio bursts from the ultra-low-power analog sensing circuitry so voltage sag and electrical noise wouldn’t skew counts. On the firmware side, I wrote and tested the embedded packet encoding and decoders end to end—from radio transmission all the way into the database.

## Rebuilding the data stack

The first version of the platform was a small team build leaning on InfluxDB and MongoDB, which got awkward fast once we needed long time-span aggregates across lots of locations. Running it in production made the bottlenecks obvious, so I rebuilt the stack myself in a monorepo and moved it onto NixOS and Kubernetes:

- ChirpStack (plus AWS IoT Core where private networks make sense) for LoRaWAN ingestion from the sensor fleet.
- Delta Lake on Azure Blob as the primary object-storage layer.
- Postgres for day-to-day application transactions (OLTP).
- DuckDB for fast analytical queries (OLAP).

I still keep ClickHouse around as an experimental second backend in case workloads outgrow DuckDB, and a few pieces of infrastructure still live on AWS.

## Working with messy real-world data

Weak radio coverage means packets drop, and standing up a new gateway isn’t always practical right away. On the ML side, I’ve built contextual models that combine historical counts with site and neighbourhood context to infer likely traffic across coverage gaps, along with an internal analytics MCP server and small-model evaluation harness for querying deployment data.

I build and operate the rebuilt stack mostly as a team of one—hardware, firmware, data pipeline, web app, and diagnosing whatever breaks in the field.
