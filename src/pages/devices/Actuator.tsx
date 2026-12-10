import { Box, Typography, Breadcrumbs, useMediaQuery, Theme, Button, Paper, Card, CardContent, Stack, CircularProgress } from "@mui/material";
import PageHeader from "../../components/layout/PageHeader";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { Actuator, Device, } from "waziup";
import { Link } from "react-router-dom";

import SensorTable from "../../components/ui/DeviceTable";
import { cleanString, lineClamp, time_ago } from "../../utils";
import { Settings } from "@mui/icons-material";
import SVGIcon from "../../components/shared/SVGIcon";
import { Android12Switch } from "../../components/shared/Switch";
import OntologiesIcons from '../../assets/ontologies.svg';
import SensorActuatorValuesChartPlot from "../../components/shared/SensorActuatorValuesChartPlot";
import ontologies from '../../assets/ontologies.json';


export default function Actuator() {
    const [device, setDevice] = useState<Device | null>(null);
    const [actuator, setActuator] = useState<Actuator | null>(null)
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
    const { id, actuatorId } = useParams();
    const getActuatorValues = useCallback(function (act: Actuator, deviceId: string, actuatorId: string) {
        window.wazigate.getActuatorValues(deviceId, actuatorId)
            .then((res) => {
                const values = (res as { time: string, value: number }[]).map((value) => {
                    const date = new Date(value.time);                    // booleans → 0/1; coerce strings; NaN from bad values would
                    // blank the whole series, so default to 0
                    const num = typeof value.value === 'boolean' ? (value.value ? 1 : 0) : Number(value.value);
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
                    return {
                        value: act.meta.quantity === 'Boolean' ? (value.value ? 'Running' : 'Stopped') : Math.round(value.value * 100) / 100,
                        modified: date.toLocaleString(),
                    }
                });
                setValues(valuesTable);
            })
            .catch(() => {
                // never leave the spinner up forever on a failed request
                setLoading(false);
            })
            .finally(() => setLoading(false));
    }, []);
    useEffect(() => {
        window.wazigate.subscribe(`devices/${id}/actuators/${actuatorId}/#`, () => {
            getActuatorValues(actuator as Actuator, id as string, actuatorId as string);
        });
        return () => {
            window.wazigate.unsubscribe(`devices/${id}/actuators/${actuatorId}/#`, () => { });
        }
    }, [graphValues, id, actuatorId, values, getActuatorValues, actuator,]);
    async function fetchMoreData() {
        const newValsx: { time: string, value: number }[] = await window.wazigate.getActuatorValues(id as string, actuatorId as string, valsLimit);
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
    useLayoutEffect(() => {
        window.wazigate.getDevice(id).then((deviceResponse) => {
            const actuator = deviceResponse.actuators.find((actuator) => actuator.id === actuatorId);
            if (actuator) {
                setActuator({ ...actuator, name: cleanString(actuator.name) });
                getActuatorValues(actuator, id as string, actuatorId as string);
            }
            setDevice({
                ...deviceResponse,
                name: cleanString(deviceResponse.name)
            })
        })
            .catch(() => {
                // getActuatorValues is not called when the device request fails,
                // so stop the spinner here instead of waiting forever
                setLoading(false);
            });
    }, [getActuatorValues, id, actuatorId]);
    // guard: an actuator without meta yet must not crash the page
    const iconPath = actuator && (actuator.meta?.kind || (actuator as Actuator & {kind:string}).kind) && ontologies.actingDevices[actuator.meta.kind as keyof typeof ontologies.actingDevices]
                    ? ontologies.actingDevices[actuator.meta.kind as keyof typeof ontologies.actingDevices].icon
                    : 'motor'
    // boolean actuators get an on/off switch, shown in BOTH states (on and off)
    const isBoolean = actuator?.meta?.quantity === 'Boolean';
    const isActuatorOn = actuator?.value === true || actuator?.value === 1;
    const handleToggleActuator = () => {
        if (!actuator) return;
        // write an explicit 0/1 instead of relying on truthiness of !value
        window.wazigate.addActuatorValue(id as string, actuator.id, isActuatorOn ? 0 : 1)
            .then(() => {
                window.wazigate.getDevice(id).then((deviceResponse) => {
                    const updated = deviceResponse.actuators.find((act) => act.id === actuatorId);
                    if (updated) setActuator({ ...updated, name: cleanString(updated.name) });
                    setDevice({
                        ...deviceResponse,
                        name: cleanString(deviceResponse.name)
                    });
                });
            })
            .catch((err) => {
                console.error('Failed to toggle actuator:', err);
            });
    };
    return (
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <PageHeader
                title={actuator?.name || 'Actuator'}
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
                        <Typography fontSize={14} sx={{ ":hover": { textDecoration: 'underline', fontWeight: '300' } }} color="text.primary">
                            <Link style={{ fontSize: 14, textDecoration: 'none', color: 'inherit' }} to={`/devices/${device?.id}`}>
                                {device?.name}
                            </Link>
                        </Typography>
                        <Typography fontSize={14} fontWeight={300} color="inherit">{'actuators'} <span style={{ fontSize: 14, color: 'inherit', fontWeight: 500 }}>/</span>  {cleanString(actuator?.name)}</Typography>
                    </Breadcrumbs>
                }
            />
            <Box sx={{ px: [2, 4], py: [0, 2], flex: 1, minHeight: 0, overflowY: 'auto' }}>

            <Box my={2} >
                {isTablet && <Button
                    onClick={() => navigate(`/devices/${device?.id}/${'actuators'}/${actuator?.id}/setting`)}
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
                                    <SVGIcon style={{ width: 32, height: 32 }} src={`${OntologiesIcons}#${actuator?.meta?.icon || iconPath}`} />
                                    <Typography gutterBottom sx={{ ...lineClamp(1) }}>{actuator?.name}</Typography>
                                    <Typography variant='subtitle2' gutterBottom sx={{ color: 'text.secondary', ...lineClamp(2) }}>{`Type: ${actuator?.meta?.kind || ''} `}</Typography>
                                </Stack>
                                <Typography variant="h4" >
                                    {isBoolean
                                        ? (isActuatorOn ? 'On' : 'Off')
                                        : (typeof actuator?.value === 'number' ? Math.round(actuator.value * 100) / 100 : (actuator?.value ?? '0.00'))}
                                    <Typography component={'span'} variant="h4">
                                        {' ' + actuator?.meta?.unitSymbol ? actuator?.meta?.unitSymbol : ''}
                                    </Typography>
                                </Typography>
                            </Box>
                            {isBoolean && (
                                <Box display='flex' alignItems='center' justifyContent='flex-end' gap={1}>
                                    <Typography variant='subtitle2' color='text.secondary'>{isActuatorOn ? 'On' : 'Off'}</Typography>
                                    <Android12Switch
                                        checked={isActuatorOn}
                                        onChange={handleToggleActuator}
                                        color='info'
                                        inputProps={{ 'aria-label': `Toggle ${actuator?.name || 'actuator'}` }}
                                    />
                                </Box>
                            )}

                            <Typography variant="subtitle2" color={'text.primary'} fontWeight={400}>
                                {
                                    actuator ? time_ago(new Date(actuator.time ? actuator.time as Date : actuator.modified).toISOString()).toString() ?? '' : ''
                                }
                            </Typography>
                        </CardContent>
                    </Card>
                </Box>


                <Box sx={{ display: 'flex', width: ['100%',], flexDirection: ['column', 'row'], gap: [1, 2], }}>
                    <Paper sx={{ width: ['100%', '50%'], px: [1], py: [1] }}>
                        <Typography variant="h6" pl={1}> Actuator Readings</Typography>
                        {
                            loading ? (
                                <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', height: matches ? 350 : 290 }}>
                                    <CircularProgress size={40} aria-label="Loading readings" />
                                </Box>
                            ) : (
                                <SensorActuatorValuesChartPlot
                                    matches={matches}
                                    graphValues={graphValues}
                                    timestamps={graphTimes}
                                    title={actuator?.name || 'actuator'}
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
                                    title={'Actuator Data'}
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

