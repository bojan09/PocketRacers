#!/bin/bash
# Build every vehicle on all cores: build_all.sh [--blend]
cd "$(dirname "$0")" || exit 1
PY=${BPY:-/opt/blender-py/venv/bin/python}
N=$(nproc)
ids=($(grep -ho "@car('[^']*" fleet/*.py | cut -d"'" -f2))
for ((k = 0; k < N; k++)); do
  sub=()
  for ((i = k; i < ${#ids[@]}; i += N)); do sub+=("${ids[i]}"); done
  "$PY" build.py vehicles "${sub[@]}" --glb "$@" &
done
wait
"$PY" build.py wheels --glb "$@"
