# Device description

Version: 2.1

## Overview

The FlowSure 300 is a volumetric infusion pump made by Veltrane Medical for delivering fluids and medicines into a patient's vein at a controlled rate. It is a Class IIb active device with embedded software. The pump weighs 2.3 kg, has a colour display and a front keypad, and is mounted on a drip stand with its built-in clamp. It is used together with FlowSure FS-series infusion sets, which are supplied separately. The pump itself does not touch the fluid, and it is not supplied sterile.

## Pumping mechanism and performance

A linear peristaltic drive presses the tubing of the infusion set in a fixed sequence, moving fluid towards the patient. At rates from 1 to 999 mL/h the delivered volume stays within 5 % of the programmed volume, and below 1 mL/h within 8 %. This accuracy is sufficient for the safe delivery of the fluids and medicines that the pump is intended for. A pressure sensor on the patient side and an ultrasonic sensor for air watch the tubing while the drive runs. When the pump door is opened, a clamp closes the tubing before the drive fingers release it, so that fluid cannot run freely from the container into the patient. A single bolus is limited to 50 mL.

## Compatible infusion sets

The pump was designed together with the FS-10 standard set and the FS-20 set with an in-line filter. Bench testing of the pump with each of these sets showed that the combination operates safely and that the pump meets its specified performance, including delivery volume and sensor response. The patient end of each set carries a screw-thread Luer connector to ISO 80369-7, whose shape does not mate with connectors for feeding tubes or spinal lines. The container end carries a spike that fits standard infusion bags and bottles. The segment that sits in the drive is keyed, so it can be seated in one direction only.

## Safety architecture

The drive is controlled by a main controller and watched by a second, independent monitoring circuit with its own sensor on the motor shaft. A single fault in the motor, the motor driver, a sensor or the control electronics is detected by this circuit or by the main controller's self-checks. Either of the two can cut power to the motor on its own. Delivery then stops, which removes the risk that the failed part would otherwise cause. Self-checks of both circuits also run each time the pump is switched on.

## Power supply

The pump runs from the mains through its internal power unit and carries a rechargeable lithium-ion battery. If mains power is lost, it changes over to the battery without interrupting the infusion, and a full battery runs the pump for about eight hours at 125 mL/h. The display shows the remaining battery charge as a bar and in hours and minutes at all times. A low-battery warning sounds when about thirty minutes of running remain, and a second, more urgent warning follows at five minutes, before the battery can no longer drive the pump.

## Electrical safety and electromagnetic compatibility

The enclosure is double insulated and the patient connection is rated as a type CF applied part. Testing for protection against electric shock under the relevant clauses of IEC 60601-1 showed that leakage currents and insulation stay within limits in normal use and with any single fault, such as an interrupted neutral conductor or a failed insulation barrier. Immunity was tested to IEC 60601-1-2 for the professional healthcare environment, including electrostatic discharge, radiated radio-frequency fields and nearby mobile phones. The pump kept delivering as programmed throughout, without false alarms or changes to its settings.
