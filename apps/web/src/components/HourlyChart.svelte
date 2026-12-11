<script lang="ts">
  import uPlot from 'uplot';
  import 'uplot/dist/uPlot.min.css';
  import type { AnalyticsHourBucket } from '@/lib/api.ts';
  import { MX_LABEL } from '@/lib/format-mx.ts';
  import { onThemeChange, themeColor } from '@/lib/theme-colors.ts';

  /**
   * Área de incidencias por hora de `GET /api/analytics` (#25 R19), común a Monitoreo y Analítica.
   * Colores de los tokens del tema activo; se redibuja al alternar el tema y al cambiar el ancho.
   */
  interface Props {
    /** Serie `hourly` del resumen. */
    hourly: AnalyticsHourBucket[];
    /** Alto del área en px: 260 en Monitoreo y 216 en Analítica. */
    height: number;
  }
  let { hourly, height }: Props = $props();

  const chartTime = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const chartDate = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  /** Pasos del eje x en horas enteras y días: con datos por hora no hay marcas de media hora (R19). */
  const HOUR = 3600;
  const STEPS = [1, 2, 3, 4, 6, 12, 24, 48, 72, 168, 336].map((hours) => hours * HOUR);

  /** El mismo color con opacidad 0, para que el degradado se desvanezca sin virar al negro. */
  function faded(ctx: CanvasRenderingContext2D, color: string): string {
    const previous = ctx.fillStyle;
    ctx.fillStyle = color;
    const normalized = String(ctx.fillStyle);
    ctx.fillStyle = previous;
    return /,\s*[\d.]+\)$/.test(normalized) ? normalized.replace(/[\d.]+\)$/, '0)') : 'transparent';
  }

  function draw(el: HTMLElement) {
    if (hourly.length === 0) return;
    const timestamps = hourly.map((bucket) => Date.parse(bucket.hour) / 1000);
    const axisTime = (timestamps.at(-1) ?? 0) - (timestamps[0] ?? 0) < 86400 ? chartTime : chartDate;
    const font = `12px ${getComputedStyle(el).fontFamily}`;
    const line = () => themeColor('--line', el);
    const axis = {
      stroke: () => themeColor('--subtle', el),
      font,
      grid: { stroke: line, width: 1 },
      ticks: { stroke: line, width: 1 },
    };
    const chart = new uPlot(
      {
        width: Math.max(el.clientWidth, 1),
        height,
        legend: { show: false },
        tzDate: (timestamp) => uPlot.tzDate(new Date(timestamp * 1000), 'America/Mexico_City'),
        series: [
          { label: 'Hora (MX)' },
          {
            label: 'Incidencias',
            stroke: () => themeColor('--chart-line', el),
            width: 2,
            fill: (plot) => {
              const { top, height: tall } = plot.bbox;
              const gradient = plot.ctx.createLinearGradient(0, top, 0, top + tall);
              const fill = themeColor('--chart-fill', el);
              gradient.addColorStop(0, fill);
              gradient.addColorStop(1, faded(plot.ctx, fill));
              return gradient;
            },
            points: { show: false },
          },
        ],
        axes: [
          {
            ...axis,
            values: (_plot, ticks) => {
              const labels = ticks.map((tick) => axisTime.format(tick * 1000));
              // Marcas dibujadas, para comprobar que son horas enteras (R19).
              el.dataset['xTicks'] = labels.join('|');
              return labels;
            },
            space: 84,
            incrs: STEPS,
          },
          // Título del eje y, como lo tenía Analítica; la leyenda sigue fuera (design.md).
          { ...axis, label: 'Incidencias', labelFont: font, labelSize: 20 },
        ],
        hooks: {
          // Tema con el que se dibujó la gráfica, para comprobar el redibujo (R19).
          draw: [() => (el.dataset['drawnTheme'] = document.documentElement.dataset['theme'] ?? '')],
        },
      },
      [timestamps, hourly.map((bucket) => bucket.count)],
      el,
    );
    const resize = new ResizeObserver(() => {
      if (el.clientWidth > 0 && chart.width !== el.clientWidth) chart.setSize({ width: el.clientWidth, height });
    });
    const stopTheme = onThemeChange(() => chart.redraw());
    resize.observe(el);
    return () => {
      resize.disconnect();
      stopTheme();
      chart.destroy();
    };
  }
</script>

<div class="hourly-chart" style:height={`${height}px`} {@attach draw}></div>
<div class="sr">
  <table>
    <caption>Incidencias por hora en {MX_LABEL}</caption>
    <thead><tr><th>Hora ({MX_LABEL})</th><th>Incidencias</th></tr></thead>
    <tbody>
      {#each hourly.filter((bucket) => bucket.count > 0) as bucket (bucket.hour)}
        <tr><td>{bucket.label}</td><td>{bucket.count}</td></tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .hourly-chart {
    width: 100%;
    min-width: 0;
    overflow: hidden;
  }
</style>
