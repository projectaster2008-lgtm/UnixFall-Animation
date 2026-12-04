# 3D Asset Manifest

The Compact cinematic renderer uses the following public-domain (CC0) asset sources. The app currently loads a lightweight 1K forest environment and PBR maps at runtime; keep texture resolution at 1K-2K for mobile.

| Asset | Source | Intended use | Maps |
|---|---|---|---|
| Forest Ground 01 | https://polyhaven.com/a/forrest_ground_01 | Leaf litter, soil, moss, roots | Diffuse, OpenGL normal, roughness, AO, optional displacement |
| Tree Bark 03 | https://polyhaven.com/a/tree_bark_03 | Instanced tree trunks | Diffuse, OpenGL normal, roughness, AO |\n| Forest Floor | https://polyhaven.com/a/forest_floor | Dry path and undergrowth variation | Diffuse, OpenGL normal, roughness, AO |
| Rock 064 | https://ambientcg.com/view?id=Rock064 | Mossy woodland stones | Base color, normal, roughness, AO |
| Forest Slope HDRI | https://polyhaven.com/a/forest_slope | Main soft forest environment lighting | HDRI |
| Mossy Forest HDRI | https://polyhaven.com/a/mossy_forest | Alternate cool woodland lighting | HDRI |

Runtime status: Forest Ground 01 (diffuse, OpenGL normal, roughness, AO) and Tree Bark 03 (diffuse, OpenGL normal, roughness) are currently wired into Compact. Forest Floor and Rock 064 are shortlisted for subsequent material variation; they are not currently loaded by the scene. The forest environment uses Drei's forest HDRI preset. The source pages above are the selected CC0 references for local packaging if offline asset delivery is needed.\n\nLicense note: Poly Haven and ambientCG publish these referenced assets under CC0. Re-check each source page before redistributing a downloaded asset pack. This manifest records the source and intended use; it is not a copy of the asset files.
