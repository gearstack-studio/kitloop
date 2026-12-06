#!/bin/bash
# Independent regression on final release R 4531801. usage: run.sh <log-name> <subdir> <command...>
R=/d/SWE_Project/reviews/final-R; W=/d/SWE_Project/kitloop-worktrees/final-R; n=$1; d=$2; shift 2; cd $W/$d || exit 9; s=$(date +%s)
free=$(powershell -NoProfile -Command "[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,2)" | tr -d '\r')
{ echo "# dir: $d  HEAD: $(git rev-parse HEAD)  tracked changes: $(git status --short --untracked-files=no | wc -l)"; echo "# command: $*"; echo "# node $(node -v), PostgreSQL 17 (local container 55132, db kitloop_test_final_r / e2e ${E2E_DB_NAME:-default}), Windows 11, free RAM at start ${free} GB"; echo "# start: $(date -Iseconds)"; } > $R/logs/$n.log
NO_COLOR=1 FORCE_COLOR=0 "$@" >> $R/logs/$n.log 2>&1; e=$?
echo "# end: $(date -Iseconds)  exit: $e  duration: $(( $(date +%s)-s ))s" >> $R/logs/$n.log; echo "$n exit=$e"; grep -E "Tests |Test Files|[0-9]+ (passed|failed|skipped|did not run)|  ✘|×" $R/logs/$n.log | head -12
