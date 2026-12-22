# Software description

Version: 2.0

## Purpose and architecture

The embedded software, release 4.2, reads the keypad and sensors, drives the motor, works out the volume delivered, manages the display and raises alarms. It is divided into a delivery control module on the main controller, a user interface module, an alarm manager and a small, separately written program on the monitoring circuit. The modules exchange data through defined interfaces with range checks on every value. The monitoring program shares no code with the delivery control module. The software is classified as safety class C under IEC 62304.

## Development life cycle

Software is developed following IEC 62304 and procedure SOP-SW-01. The work runs through planning, requirements, architecture, detailed design, implementation, integration, system testing and release, with a documented review closing each stage. Requirements are traced to design items and tests. Source code is kept under version control, every change is reviewed by a second engineer, and static analysis runs on each build. Problems found after release go through the same problem resolution and change process, and each release has a record of its contents and known anomalies.

## Software risk management

Software risk management is part of the device's risk management. For each software item the team asks how its failure could contribute to a hazardous situation, for example by computing a wrong rate, losing the programmed values or suppressing an alarm. Probability of a software failure is not estimated; it is assumed that the failure occurs, and severity decides the rigour required. Control measures become software requirements, are traced to tests and are checked again after every change. Known anomalies are assessed for their effect on safety before a release is approved.

## Verification and validation

Verification consists of unit tests, integration tests and system tests against every software requirement. Release 4.2 passed all 612 system tests. Repeated delivery runs on ten pumps gave the same volumes within the stated accuracy from run to run, and 2,000 hours of continuous operation across the test fleet produced no software failure, reset or missed alarm, showing that the software performs repeatably and reliably in its intended use. Validation in a simulated ward confirmed that the software meets the needs set out for infusion therapy. The results are recorded in the test report TR-300-SW.

## Fault handling

The software is built to contain a single fault in its own execution. A hardware watchdog resets the main controller if a task stalls. Stored settings are held in duplicate with checksums and compared before each use. The program memory is checked at start-up and during running. If any of these checks fails, or a calculated rate falls outside its plausible range, delivery is stopped, which removes the risk that the fault would otherwise cause. The software never resumes delivery on its own after such a fault; a person has to restart it.
