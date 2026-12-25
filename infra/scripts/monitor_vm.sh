#!/usr/bin/env bash
# Live CPU & RAM monitor for jenkins-ci-vm (tracks current + peak/max per session)
# Usage: bash infra/scripts/monitor_vm.sh [zone] [interval_sec]

set -euo pipefail

ZONE="${1:-us-west4-b}"
INTERVAL="${2:-2}"
INSTANCE="jenkins-ci-vm"

echo "Connecting to $INSTANCE ($ZONE) via IAP SSH (polling every ${INTERVAL}s, Ctrl+C to stop)..."

gcloud compute ssh "$INSTANCE" --zone="$ZONE" --tunnel-through-iap --command="
python3 -u - $INTERVAL <<'PYEOF'
import os, subprocess, sys, time

interval = float(sys.argv[1]) if len(sys.argv) > 1 else 2.0

def read_cpu():
    with open('/proc/stat') as f:
        parts = [int(x) for x in f.readline().split()[1:]]
    idle = parts[3] + parts[4]
    total = sum(parts)
    return idle, total

def read_mem():
    info = {}
    with open('/proc/meminfo') as f:
        for line in f:
            k, v = line.split(':', 1)
            info[k] = int(v.strip().split()[0]) # kB
    total_mb = info['MemTotal'] / 1024.0
    avail_mb = info['MemAvailable'] / 1024.0
    used_mb = total_mb - avail_mb
    pct = (used_mb / total_mb) * 100.0 if total_mb else 0.0
    return used_mb, total_mb, pct

def to_mib(s):
    s = s.strip()
    for unit, mult in [('GiB', 1024.0), ('MiB', 1.0), ('KiB', 1/1024.0), ('GB', 953.674), ('MB', 0.953674), ('kB', 0.000953674), ('B', 1/(1024.0*1024.0))]:
        if s.endswith(unit):
            try:
                return float(s[:-len(unit)].strip()) * mult
            except ValueError:
                return 0.0
    return 0.0

def read_docker():
    try:
        out = subprocess.check_output(
            ['sudo', 'docker', 'stats', '--no-stream', '--format', '{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}|{{.MemPerc}}'],
            stderr=subprocess.DEVNULL, text=True
        )
    except Exception:
        return []
    rows = []
    for line in out.strip().splitlines():
        if not line:
            continue
        name, cpu_s, mem_s, mem_p = line.split('|')
        cpu = float(cpu_s.rstrip('%') or 0)
        mem_used = to_mib(mem_s.split('/')[0])
        mem_pct = float(mem_p.rstrip('%') or 0)
        rows.append((name, cpu, mem_used, mem_pct))
    return rows

prev_idle, prev_total = read_cpu()
max_host_cpu = 0.0
max_host_mem = 0.0
max_host_mem_pct = 0.0
max_containers = {} # name -> (max_cpu, max_mem_mib)

try:
    while True:
        time.sleep(interval)
        idle, total = read_cpu()
        d_idle, d_total = idle - prev_idle, total - prev_total
        prev_idle, prev_total = idle, total
        host_cpu = (1.0 - d_idle / d_total) * 100.0 if d_total else 0.0

        used_mb, total_mb, mem_pct = read_mem()
        max_host_cpu = max(max_host_cpu, host_cpu)
        max_host_mem = max(max_host_mem, used_mb)
        max_host_mem_pct = max(max_host_mem_pct, mem_pct)

        containers = read_docker()
        for name, cpu, mem_mb, _ in containers:
            mc, mm = max_containers.get(name, (0.0, 0.0))
            max_containers[name] = (max(mc, cpu), max(mm, mem_mb))

        # Clear screen & print dashboard
        sys.stdout.write('\033[2J\033[H')
        print(f'=== jenkins-ci-vm Monitor ({time.strftime(\"%H:%M:%S\")}) ===\n')
        print(f'HOST   | CPU: {host_cpu:5.1f}% (Max: {max_host_cpu:5.1f}%)  |  RAM: {used_mb:6.0f} / {total_mb:.0f} MiB ({mem_pct:4.1f}%)  (Max: {max_host_mem:6.0f} MiB / {max_host_mem_pct:4.1f}%)\n')
        print(f'{\"CONTAINER\":<28} {\"CPU %\":>8} {\"MAX CPU\":>9} {\"RAM (MiB)\":>11} {\"MAX RAM\":>11}')
        print('-' * 72)
        active_names = {c[0] for c in containers}
        for name, cpu, mem_mb, _ in containers:
            mc, mm = max_containers[name]
            print(f'{name:<28} {cpu:7.1f}% {mc:8.1f}% {mem_mb:10.1f} {mm:10.1f}')
        for name, (mc, mm) in max_containers.items():
            if name not in active_names:
                print(f'{name + \" (exited)\":<28} {\"-\":>8} {mc:8.1f}% {\"-\":>11} {mm:10.1f}')

        print('\nTOP 5 PROCESSES BY RAM:')
        try:
            ps_out = subprocess.check_output(['ps', '-eo', 'comm,pmem,rss', '--sort=-rss'], text=True).splitlines()[1:6]
            for line in ps_out:
                parts = line.split()
                if len(parts) >= 3:
                    proc, pmem, rss_kb = parts[0], parts[1], int(parts[2])
                    print(f'  {proc:<24} {rss_kb/1024:7.1f} MiB ({pmem}%)')
        except Exception:
            pass
        sys.stdout.flush()
except KeyboardInterrupt:
    print('\nStopped.')
PYEOF
"
