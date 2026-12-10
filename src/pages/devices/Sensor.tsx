import { Box, Typography, Breadcrumbs, Button, Theme, useMediaQuery, Paper, Stack, Card, CardContent, CircularProgress } from "@mui/material";
import PageHeader from "../../components/layout/PageHeader";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { Device, Sensor } from "waziup";
import { Link } from "react-router-dom";

import SensorTable from "../../components/ui/DeviceTable";
import { cleanString, lineClamp, time_ago } from "../../utils";
import { Settings } from "@mui/icons-material";
import SVGIcon from "../../components/shared/SVGIcon";
import OntologiesIcons from '../../assets/ontologies.svg';
import SensorActuatorValuesChartPlot from "../../components/shared/SensorActuatorValuesChartPlot";
import ontologies from '../../assets/ontologies.json';

export default function DeviceSensor() {
    const [device, setDevice] = useState<Device | null>(null);
    const [sensor, setSensor] = useState<Sensor | null>(null)
    const [values, setValues] = useState<{ value: number | string, modified: string }[]>([]);
    const [valsLimit, setValsLimit] = useState<number>(700);
    const [graphValues, setGraphValues] = useState<{ y: number, x: string }[]>([]);
    // true while the device and/or its readings are being fetched
    const [loading, setLoading] = useState<boolean>(true);
    // zero-pad helper for the date/time labels
    const p = (n: number) => String(n).padStart(2, '0');
    // full epoch-ms per reading, parallel to graphValues, for the CSV export
    const [graphTimes, setGraphTimes] = useState<number[]>([]);
    const [matches] = useOutletContext<[matches: boolean]>();
    const isTablet = useMediaQuery((theme: Theme) => theme.breakpoints.up('sm'));

    const navigate = useNavigate();
    const { id, sensorId } = useParams();

    const getGraphValues = useCallback(function (deviceId: string, sensorId: string) {
        window.wazigate.getSensorValues(deviceId, sensorId)
            .then((res) => {
                const values = (res as { time: string, value: number }[]).map((value) => {
                    const date = new Date(value.time);
                    // booleans → 0/1; coerce strings; NaN would blank the series
                    const num = (typeof value.value === 'boolean') ? (value.value ? 1 : 0) : Math.round(value.value * 100) / 100;
                    return {
                        y: Number.isFinite(num) ? num : 0,
                        // include the date so points on different days are distinguishable
                        x: `${p(date.getFullYear())}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`
                    }
                });
                setGraphValues(values);
                setGraphTimes((res as { time: string }[]).map((value) => new Date(value.time).getTime()));
                const valuesTable = (res as { time: string, value: number }[]).map((value) => {
                    const date = new Date(value.time);
                    const num = Math.round(value.value * 100) / 100;
                    return {
                        value: Number.isFinite(num) ? num : (value.value ?? ''),
                        modified: date.toLocaleString()
                    }
                })
                setValues(valuesTable);
            })
            .catch(() => {
                // never leave the spinner up forever on a failed request
                setLoading(false);
            })
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        window.wazigate.subscribe(`devices/${id}/sensors/${sensorId}/#`, () => {
            getGraphValues(id as string, sensorId as string);
        })
        return () => {
            window.wazigate.unsubscribe(`devices/${id}/sensors/${sensorId}/#`, () => { });
        }
    }, [graphValues, id, sensorId, values, sensor, getGraphValues]);

    async function fetchMoreData() {
        const newValsx: { time: string, value: number }[] = await window.wazigate.getSensorValues(id as string, sensorId as string, valsLimit);
        setValsLimit(valsLimit + 200);
        const valuesGraph = (newValsx as { time: string, value: number }[]).map((value) => {
            const date = new Date(value.time);
            const num = Math.round(value.value * 100) / 100;
            return {
                y: Number.isFinite(num) ? num : 0,
                x: `${p(date.getFullYear())}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`
            }
        });
        setGraphValues(valuesGraph);
        setGraphTimes(newValsx.map((value) => new Date(value.time).getTime()));
        const valuesTable = (newValsx as { time: string, value: number }[]).map((value) => {
            const date = new Date(value.time);
            return {
                value: Math.round(value.value * 100) / 100,
                modified: `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`
            }
        });
        setValues(valuesTable);
    }

    
    // guard: a sensor without meta yet must not crash the page
    const iconPath = sensor && (sensor.meta?.kind || (sensor as Sensor & {kind:string}).kind) && ontologies.sensingDevices[sensor.meta.kind as keyof typeof ontologies.sensingDevices]
                    ? ontologies.sensingDevices[sensor.meta.kind as keyof typeof ontologies.sensingDevices].icon
                    : 'temperature';

    useLayoutEffect(() => {
        window.wazigate.getDevice(id).then((deviceResponse) => {
            const sensor = deviceResponse.sensors.find((sensor) => sensor.id === sensorId);
            if (sensor) {
                setSensor({ ...sensor, name: cleanString(sensor.name) });
                getGraphValues(id as string, sensorId as string);
            }
            setDevice({
                ...deviceResponse,
                name: cleanString(deviceResponse.name)
            })
        })
            .catch(() => {
                // getGraphValues is not called when the device request fails,
                // so stop the spinner here instead of waiting forever
                setLoading(false);
            });
    }, [getGraphValues, id, sensorId]);

    return (
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <PageHeader
                title={sensor?.name || 'Sensor'}
                breadcrumbs={
                    <Breadcrumbs aria-label="breadcrumb">
                        <Typography fontSize={14} sx={{ ":hover": { textDecoration: 'underline' } }} color="text.primary">
                            <Link style={{ fontSize: 14, textDecoration: 'none', color: 'black', fontWeight: '300' }} color="black" to="/">
                                Home
                            </Link>
                        </Typography>
                        <Typography fontSize={14} sx={{ ":hover": { textDecoration: 'underline' } }} color="text.primary">
                            <Link style={{ fontSize: 14, textDecoration: 'none', color: 'black', fontWeight: '300' }} color="black" to="/devices">
                                Devices
                            </Link>
                        </Typography>
                        <Typography fontSize={14} sx={{ fontWeight: '300', ":hover": { textDecoration: 'underline' } }} color="text.primary">
                            <Link style={{ fontSize: 14, fontWeight: '300', textDecoration: 'none', color: 'inherit' }} to={`/devices/${device?.id}`}>
                                {device?.name}
                            </Link>
                        </Typography>
                        <Typography fontSize={14} fontWeight={300} color="inherit">sensors <span style={{ fontSize: 14, color: 'inherit', fontWeight: 500 }}>/</span>  {cleanString(sensor?.name)}</Typography>
                    </Breadcrumbs>
                }
            />
            <Box sx={{ px: [2, 4], py: [0, 2], flex: 1, minHeight: 0, overflowY: 'auto' }}>

            <Box my={2} >
                {isTablet && <Button
                    onClick={() => navigate(`/devices/${device?.id}/sensors/${sensor?.id}/setting`)}
                    variant="text"
                    startIcon={<Settings />}
                    sx={{
                        px: 2,
                        color: 'gray',       // Text and icon color
                        '& .MuiButton-startIcon': {
                            color: 'gray',
                        },
                        bgcolor: '#e5e5e5'
                    }}
                >
                    Settings
                </Button>
                }
            </Box>

            <Box display='flex' flexDirection={['column']} gap={2} px={[]} py={[]}>
                <Box width={['100%',]} display='flex' flexDirection='column' gap={1}>
                    <Card elevation={1} sx={{ width: ['100%', 350] }}>
                        <CardContent>
                            <Box display='flex' justifyContent='space-between' alignItems='center'>
                                <Stack>
                                    <SVGIcon style={{ width: 32, height: 32 }} src={`${OntologiesIcons}#${sensor?.meta?.icon || iconPath}`} />
                                    <Typography gutterBottom sx={{ ...lineClamp(1) }}>{sensor?.name}</Typography>
                                    <Typography variant='subtitle2' gutterBottom sx={{ color: 'text.secondary', ...lineClamp(2) }}>{`Type: ${sensor?.meta?.kind ||""} `}</Typography>
                                </Stack>
                                <Typography variant="h4" >
                                    {typeof sensor?.value === 'number' ? Math.round(sensor.value * 100) / 100 : (sensor?.value ?? '0.00')}
                                    <Typography component={'span'} variant="h4">
                                        {' ' + sensor?.meta?.unitSymbol ? sensor?.meta?.unitSymbol : ''}
                                    </Typography>
                                </Typography>
                            </Box>

                            <Typography variant="subtitle2" color={'text.primary'} fontWeight={400}>
                                {
                                    sensor ? time_ago(new Date(sensor.time ? sensor.time : sensor.modified).toISOString()).toString() ?? '' : ''
                                }
                            </Typography>
                        </CardContent>
                    </Card>
                </Box>

                <Box sx={{ display: 'flex', width: ['100%',], flexDirection: ['column', 'row'], gap: [1, 2], }}>
                    <Paper sx={{ width: ['100%', '50%'], px: [1], py: [1] }}>
                        <Typography variant="h6" pl={1}> Sensor Readings</Typography>
                        {
                            loading ? (
                                <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', height: matches ? 350 : 290 }}>
                                    <CircularProgress size={40} aria-label="Loading readings" />
                                </Box>
                            ) : (
                                <SensorActuatorValuesChartPlot
                                    graphValues={graphValues}
                                    matches={matches}
                                    timestamps={graphTimes}
                                    title={sensor?.name || 'sensor'}
                                />
                            )
                        }
                    </Paper>
                    <Paper sx={{ width: ['100%', '50%'] }} >
                        {
                            loading ? (
                                <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
                                    <CircularProgress size={40} aria-label="Loading readings table" />
                                </Box>
                            ) : values.length > 0 ? (
                                <SensorTable
                                    title={'Sensor Data'}
                                    fetchMoreData={fetchMoreData}
                                    values={values}
                                />
                            ) : (
                                <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
                                    <Typography fontSize={14} fontWeight={300} color={'#1D2129'}>No readings available</Typography>
                                </Box>
                            )
                        }
                    </Paper>
                </Box>
            </Box>
            </Box>
        </Box>
    );
}
