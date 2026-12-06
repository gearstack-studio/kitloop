#!/bin/bash
R=/d/SWE_Project/reviews/final-R; X=$R/scripts/run.sh
$X 00-server-npm-ci server npm ci
$X 01-client-npm-ci client npm ci
$X 02-e2e-npm-ci e2e npm ci
docker exec kitloop-rv132-pg psql -U rv132 -d postgres -c "CREATE DATABASE kitloop_test_final_r" 2>&1 | tail -1
DATABASE_URL="postgresql://rv132@127.0.0.1:55132/kitloop_test_final_r?schema=public" $X 03-server-migrate server npx prisma migrate deploy
echo SETUP DONE
