interface Props{
    graphValues: {x: string,y:number}[]
    /** full timestamp (epoch ms) per reading — same order as graphValues.
     *  Used for the CSV export, which must carry real dates, not just HH:MM. */
    timestamps?: number[]
    /** seed for the CSV file name, e.g. "Temp" */
    title?: string
    matches: boolean
}
import Chart from 'react-apexcharts';

// Build the CSV ourselves so rows carry a real date+time.
// (ApexCharts' built-in exporter only writes the x-axis category, which here is
// the label "HH:MM" — it cannot know the date regardless of formatters.)
function downloadCsv(fileName: string, values: number[], timestamps: number[] | undefined) {
    const escape = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const rows = ['Timestamp,Value'];
    values.forEach((y, i) => {
        const ts = timestamps?.[i];
        // Local time, same as the readings table: YYYY-MM-DD HH:mm:ss +HH:MM
        let stamp = '';
        if (Number.isFinite(ts)) {
            const d = new Date(ts as number);
            const p = (n: number, w = 2) => String(n).padStart(w, '0');
            // getTimezoneOffset() is minutes behind UTC (EAT = -180), so flip it
            const offMin = -d.getTimezoneOffset();
            const sign = offMin >= 0 ? '+' : '-';
            const abs = Math.abs(offMin);
            const offset = `${sign}${p(Math.floor(abs / 60))}:${p(abs % 60)}`;
            stamp =
                `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` +
                ` ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${offset}`;
        }
        rows.push(`${escape(stamp)},${escape(String(y))}`);
    });
    // BOM so Excel opens UTF-8 correctly
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName || 'readings'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export default function SensorActuatorValuesChartPlot({graphValues,matches,timestamps,title}:Props) {
    const values = graphValues.map((value) => value.y);
    return (
        <Chart
            options={{
                chart: {
                    id: 'sensor_actuator_plot',
                    // height: 350,
                    type: 'area',
                    zoom: {
                        enabled: true,
                    },
                    animations: {
                        enabled: true,
                        easing: 'linear',
                        dynamicAnimation: {
                            speed: 1000
                        }
                    },
                    toolbar: {
                        show: true,
                        tools: {
                            // hide the built-in CSV item: it exports "HH:MM" with no date
                            download: false,
                            selection: true,
                            zoom: true,
                            zoomin: true,
                            zoomout: true,
                            pan: true,
                            reset: true,
                            customIcons: [
                                {
                                    title: 'Download CSV (with dates)',
                                    // simple download glyph
                                    icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
                                    index: 0,
                                    click: () => downloadCsv(title || 'readings', values, timestamps),
                                },
                            ],
                        },
                    },
                },
                xaxis: {
                    categories: graphValues.map((value) => value.x),
                    tickAmount: 10,
                    // type: 'numeric',
                    labels: {
                        // "YYYY-MM-DD HH:mm" is too wide to centre on the first/last
                        // tick — it gets clipped at the plot edges. Split it in two
                        // lines: date on top, time below.
                        formatter: (val: string | number) => {
                            const [date, time] = String(val).split(' ');
                            return time ? [date, time] : String(val);
                        },
                        // keep the outermost labels fully inside the plot area
                        offsetX: 0,
                        style: {
                            fontSize: '11px',
                        },
                    },
                },
                grid: {
                    // room for the labels' width so they aren't clipped at the edges
                    padding: {
                        left: 34,
                        right: 34,
                    },
                },
                markers: {
                    size: 0,
                },
                dataLabels: {
                    enabled: false
                },
                stroke: {
                    curve: 'smooth',
                    width: 2
                },
                colors: ['#4592F6'],
            }}
            series={[
                {
                    name: "series-1",
                    data: values
                }
            ]}
            type="area"
            width={'100%'}
            height={matches ? 350 : 290}
        />
    )
}
