# Lucy Robotics

**Open Source Ecosystem for Robot Interaction and Control**

[![Discord](https://img.shields.io/discord/1272611839775084564?color=5865F2&label=Community&logo=discord&logoColor=white)](https://discord.gg/g4KNZ3eeBd)

If you want to talk about our projects, share ideas, or get involved, please join us on our [Discord server](https://discord.gg/g4KNZ3eeBd).

We build open-source software that makes robotics simple. With Lucy, control any robot yourself, from your own code, with an AI agent, or by talking to it through HuRI.

We started with [InMoov](https://inmoov.fr/), the humanoid created by **Gael LANGEVIN**. Our main focus today is the [SO-ARM101](https://github.com/TheRobotStudio/SO-ARM100), an affordable robot arm, and you can add your own robot.

## Project Structure

### [Lucy](https://github.com/Lucy-Robotics/lucy) | Robot Control
Lucy lets you control any robot, the same way, on real hardware and in simulation. It runs natively on Linux, macOS and Windows.
* **Control Panel:** A web interface to see, move and calibrate the robot.
* **Backends:** The same commands drive the emulator, Gazebo or the real robot.
* **Addons:** Build anything you want on top of Lucy. Included: teleoperation, poses, camera streams.
* **Safety:** Position limits and thermal protection run in the Rust firmware.
* **Built with:** ROS 2 Jazzy, ros2_control, Rust, C++, Python and TypeScript.

---

### [HuRI](https://github.com/Lucy-Robotics/HuRI) | Human-Robot Interaction
HuRI is an AI centric framework focusing on how the machine speaks, remembers, and moves.
* **Speech-to-Speech (S2S):** A custom pipeline that handles real time voice recognition, passes it through a multi model architecture, and outputs low latency speech.
* **Memory Layers:** Implements a cognitive framework for short, medium, and long term memory, allowing the robot to maintain context over multiple sessions.
* **Kinematic Grounding:** HuRI computes spatial points and transmits them to the robot, ensuring that arm, head, and facial movements are procedurally generated to match the conversation.

## Our Open Source Pledge
We believe that the future of robotics belongs to the community. Lucy Robotics is committed to keeping our software, documentation, and research open and accessible. By providing our tools under open source licenses, we aim to lower the barrier to entry for robotics and encourage a collaborative environment where developers can build upon our work without proprietary restrictions.

## Getting started
Start with the [Lucy repository](https://github.com/Lucy-Robotics/lucy): install it and move your first arm, no robot needed.

## Our robots

### InMoov, our first platform

We chose **InMoov**, created by French sculptor and designer **Gael LANGEVIN**, as our first platform. Its **Creative Commons** licensing and established community make it an ideal foundation for rapid experimentation and collaborative development. By using a widely accessible open-source hardware standard, we ensure that our software remains verifiable and reproducible by researchers and makers worldwide.

<img src="https://github.com/user-attachments/assets/5527703e-4fa9-4ef3-88d6-c5726f98082a" width="50%">

### SO-ARM101, our focus today

We now focus on the **SO-ARM101**, an open-source robot arm that is affordable and easy to build. Its motors report much more than their position, and Lucy shows it live: load, current, effort and temperature for every joint. Lucy also guides you through the calibration, and cuts the torque of a motor that overheats.

## Documentation

Our projects are fully documented, you can access said documentation at [docs.lucy-robotics.com](https://docs.lucy-robotics.com/share/p1x9ikjkhf/p/public-documentation-EExgMX2REV).

## The teams

Our project is divided into 2 teams, each focusing on a specific aspect of the project:

### Lucy // Embedded Systems Team

- [Antoine ESMAN](https://github.com/Arcod7)
- [Axelle CHYPRE](https://github.com/Cadavre-chan)
- [Charles MADJERI](https://github.com/charlesmadjeri)
- [Maël RABOT](https://github.com/Mael-RABOT)
- [Mathieu BOREL](https://github.com/m-brl)
- [Samuel BRUSCHET](https://github.com/sambrus)

### Huri // AI Team

- [Adrien AUDIARD](https://github.com/Popochounet)
- [Matthias VON RAKOWSKI](https://github.com/MatthiasvonRakowski)
- [Thomas POMMIER](https://github.com/thomas-pommier-epi)

## Licences

All our projects are licensed under the [GPL-3.0 License](https://www.gnu.org/licenses/gpl-3.0.fr.html) (GNU General Public License v3.0) if not otherwise specified.

Parts of our projects that are derived from InMoov files (including Blender models, CAD files, and STL files) are based on the original work by **Gael LANGEVIN**.

**Original Work:** InMoov by Gael Langevin  
**License:** [Creative Commons Attribution-NonCommercial (CC BY-NC)](https://creativecommons.org/licenses/by-nc/4.0/)  
**Source:** http://inmoov.fr/  
**Applies to:** Blender files, CAD files, STL files, and other 3D models derived from InMoov

## Contact

For any questions or inquiries, please contact us [here](mailto:contact@lucy-robotics.com).
