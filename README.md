# Ψ0.1 project page

A static page: `index.html`, `assets/css/style.css`, `assets/js/main.js`, and the media under `assets/`.

Open `index.html` in a browser; no server is needed.

| Folder | Contents |
| --- | --- |
| `assets/video/` | Real clips, H.264, with a poster frame each. The page opens with the tracked 1080p feature (`foot_tracked_8x_1080p`: footage at 8×, instruction pauses at normal speed), and the complete uncut run at original speed (`long_routine_1x_720p`, re-encoded from `MonitorSuccess.MP4` to H.264 720p, no audio) follows the results. The cleaning excerpt uses September 16 event timestamps. The tabletop example (`tabletop_ego_basket_2x`) is the head-camera recording of run `20260920-000534-380412` (yellow lion toy, then banana, into the white basket; 672×376, 10 fps source) at 2×. The switch to the banana is the logged one; the other segment boundaries are marked from the footage, because this copy of the run has no subtask-predictor log. |
| `assets/img/steer/` | One logged camera frame and six world-model predictions from it (two prompts × Δt 0.8 / 2.0 / 4.0 s, seed 0). |
| `assets/img/pretrain/` | Frames of one EgoDex demonstration at t, t + 1 s, t + 2 s and t + 4 s. |
| `assets/img/figures/` | The task overview figure and whole-body controller cutouts. |
| `assets/img/logos/` | Affiliation logos. |

Links marked with a dashed outline (Paper, Code, Models, Data) are placeholders.
