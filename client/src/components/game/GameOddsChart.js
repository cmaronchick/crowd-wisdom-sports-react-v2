

import React from 'react'
import PropTypes from 'prop-types'
import {VictoryLine, VictoryChart, VictoryAxis, VictoryTheme, VictoryVoronoiContainer} from 'victory'
import dayjs from 'dayjs'


const GameOddsChart = (props) => {
    const { game, chartType } = props;
    if (!game) {
        return (<div>No game provided</div>)
    }
    const { odds } = game;
    const history = [...(odds && Array.isArray(odds.history) ? odds.history : [])]
        .filter((entry) => entry && entry.date)
        .sort((a, b) => new Date(a.date) - new Date(b.date))

    let firstSpread = {
        date: null,
        spread: null
    }, firstTotal = {
        date: null,
        total: null
    }
    if (history.length === 0) {
        return (
            <div></div>
        )
    }
    history.forEach((historyEntry) => {
        if (!firstSpread.date && (historyEntry.spread || historyEntry.spread === 0 || historyEntry.spread !== '')) {
            firstSpread = {
                date: historyEntry.date,
                spread: historyEntry.spread
            }
        }
        if (!firstTotal.date && (historyEntry.total || historyEntry.total === 0 || historyEntry.total !== '')) {
            firstTotal = {
                date: historyEntry.date,
                total: historyEntry.total
            }
        }
    })
    let labels = []
    let dataSpread = []
    let dataSpreadVig = []
    let dataTotal = []
    let dataTotalVig = []

    // get min and max values for spread and total for the chart y axis
    if (history.length > 0) {
        history.forEach((oddsElement) => {
            if (oddsElement.spread !== '' || oddsElement.total !== '') {
                labels.push(`${new Date(oddsElement.date).getMonth() + 1}/${new Date(oddsElement.date).getDate()}`)
                if (oddsElement.spread !== '') {
                    dataSpread.push(oddsElement.spread !== '' ? oddsElement.spread : null)
                    dataSpreadVig.push(oddsElement.spreadOdds !== '' ? ((100/Math.abs(oddsElement.spreadOdds)) + 1).toFixed(2) : null)
                }
                if (oddsElement.total !== '') {
                    dataTotal.push(oddsElement.total ? oddsElement.total : null)
                    dataTotalVig.push(oddsElement.totalOdds !== '' ? ((100/Math.abs(oddsElement.spreadOdds)) + 1).toFixed(2) : null)
                }
            }
        })
    }
    
  let spreadArray = []
  let spreadVigArray = []
  let totalArray = []
  let totalVigArray = []
  let dateTicks = []
  let oddsLength = 1, lastDate, lastSpread, lastSpreadOdds, lastTotal, lastTotalOdds;
    
  history.forEach((odds) => {
    const { date, spread, spreadOdds, total, totalOdds } = odds
    let spreadAdded = false, totalAdded = false;
    const timeDifference = new Date(game.startDateTime).getTime() - new Date(date).getTime()
    const daysDifference = timeDifference/(1000*60*60*24)
    let oddsTimeDifference = new Date(date).getTime() - new Date(lastDate).getTime()
    let oddsDaysDifference = oddsTimeDifference ? oddsTimeDifference/(1000*60*60*24) : 2
    if (daysDifference <= 8 && (((spread || total)
    && (spread !== lastSpread || spreadOdds !== lastSpreadOdds || total !== lastTotal || totalOdds !== lastTotalOdds)) || oddsDaysDifference > 1)) {
        if (spread !== '' && (spread !== lastSpread || lastSpreadOdds !== spreadOdds || oddsDaysDifference < -1)) {
            lastSpread = spread;
            lastSpreadOdds = spreadOdds;
            lastDate = date;
            spreadArray.push({x: date, y: spread})
            if (Number.isInteger(spreadOdds)) {
                let spreadDecimalOdds = (100/Math.abs(spreadOdds)) + 1;

                spreadVigArray.push({x: date, y: spreadDecimalOdds})
            }
            spreadAdded = true;
        }
        if (odds.total !== '' && odds.total > 0 && (total !== lastTotal || lastTotalOdds !== totalOdds || oddsDaysDifference < -1)) {

            lastTotal = spread;
            lastTotalOdds = spreadOdds;
            totalArray.push({x: odds.date, y: odds.total})
            if (Number.isInteger(odds.totalOdds)) {
                let totalDecimalOdds = (100/Math.abs(odds.totalOdds)) + 1;
                totalVigArray.push({x: odds.date, y: totalDecimalOdds})
            }
            totalAdded = true;
        }
        if (spreadAdded || totalAdded) {
            dateTicks.push(odds.date)
            oddsLength++;
        }
      }
  })
  // console.log(`spreadArray`, spreadArray)
  dateTicks.sort((a,b) => a < b ? -1 : 1)
  spreadArray.sort((a,b) => new Date(a.x) - new Date(b.x))
  spreadVigArray.sort((a,b) => new Date(a.x) - new Date(b.x))
  totalArray.sort((a,b) => new Date(a.x) - new Date(b.x))
  totalVigArray.sort((a,b) => new Date(a.x) - new Date(b.x))
    // console.log({dataSpread});
    const validSpreadValues = dataSpread.filter((value) => value !== null && value !== undefined && value !== '')
    const validTotalValues = dataTotal.filter((value) => value !== null && value !== undefined && value !== '')
    const validSpreadVigValues = dataSpreadVig.filter((value) => value !== null && value !== undefined && value !== '')
    const validTotalVigValues = dataTotalVig.filter((value) => value !== null && value !== undefined && value !== '')
    let dataSpreadMin = validSpreadValues.length > 0 ? Math.min(...validSpreadValues) : 0,
        dataSpreadMax = validSpreadValues.length > 0 ? Math.max(...validSpreadValues) : 0,
        dataSpreadVigMin = validSpreadVigValues.length > 0 ? Math.min(...validSpreadVigValues.map(Number)) : 0,
        dataSpreadVigMax = validSpreadVigValues.length > 0 ? Math.max(...validSpreadVigValues.map(Number)) : 0,
        dataTotalMin = validTotalValues.length > 0 ? Math.min(...validTotalValues) : 0,
        dataTotalMax = validTotalValues.length > 0 ? Math.max(...validTotalValues) : 0,
        dataTotalVigMin = validTotalVigValues.length > 0 ? Math.min(...validTotalVigValues.map(Number)) : 0,
        dataTotalVigMax = validTotalVigValues.length > 0 ? Math.max(...validTotalVigValues.map(Number)) : 0;

    let spreadMin = (dataSpreadMin > 0) ? 0 : Math.floor(dataSpreadMin * 1.5);
    let spreadMax = (dataSpreadMax > 0) ? Math.floor(dataSpreadMax * 1.5) : 0;
    let spreadVigMin = (dataSpreadVigMin > 0) ? 100 : Math.floor(dataSpreadVigMin * 1.5);
    let spreadVigMax = Math.floor(dataSpreadVigMax * 1.5);
    let totalMin = Math.floor(dataTotalMin * 0.5);
    let totalMax = Math.floor(dataTotalMax * 1.2);
    let totalVigMin = 0;
    let totalVigMax = Math.floor(dataTotalVigMax * 1.5);
    let chartData = {
        labels: labels,
        datasets: [{
            label: 'Spread',
            yAxisID: 'spread',
            backgroundColor: '#124734',
            fill: false,
            data: dataSpread
        }, {
            label: 'Total',
            yAxisID: 'total',
            backgroundColor: '#e04403',
            fill: false,
            data: dataTotal
        }]
    }
    let chartOptions = {
            scales: {
                yAxes: [{
                    id: 'spread',
                    type: 'linear', 
                    position: 'left',
                    ticks: {
                        suggestedMin: spreadMin,
                        suggestedMax: spreadMax
                    }
                },{
                    id: 'total',
                    type: 'linear',
                    position: 'right',
                    ticks: {
                        suggestedMin: totalMin,
                        suggestedMax: totalMax
                    }
                }]
            }
        }
    console.log({spreadArray, totalArray})
    
    // console.log(`dataTotalVig, totalVigArray`, dataTotalVig, totalVigArray, totalVigMax)
    return (
        <div className="chartContainer">
            <div>Open: {(history.length > 0) ? `${dayjs(firstSpread.date).format('MMMM DD')} Spread: ${firstSpread.spread} Total: ${firstTotal.total}` : null}</div>
            <div>Last: {(history.length > 0) ? `${dayjs(history[history.length - 1].date).format('MMMM DD')} Spread: ${history[history.length - 1].spread} Total: ${history[history.length - 1].total}` : null}</div>            {game.predictions ? (
                <div>Number of Predictions: {game.predictions.length}</div>
            ) : null}
            {chartData && chartOptions && (
                chartType === 'total' ? (
                <VictoryChart
                animate={{
                    duration: 500,
                    easing: 'linear'
                }}
                containerComponent={
                    <VictoryVoronoiContainer
                      labels={({ datum }) => `${datum.y}`}
                    />}>
                    <VictoryAxis
                        tickCount={5}
                        tickFormat={(x) => dayjs(x).format('DD MMM')} />
                        <VictoryAxis dependentAxis
                        domain={{y: [0, totalMax]}} />
                        <VictoryLine data={totalArray} style={{
                            data: {stroke: '#cc2936'},
                            parent: { backgroundColor: "#fff"}
                        }} />
                </VictoryChart>
                ) : chartType === 'spread' ? (
                    <VictoryChart
                    animate={{
                        duration: 500,
                        easing: 'linear'
                    }}
                    containerComponent={
                        <VictoryVoronoiContainer
                            labels={({ datum }) => `${dayjs(datum.x).format('DD MMM')}: ${datum.y === 0 ? 'PICKEM' : (game.homeTeam.code + ` ` + (datum.y > 0 ? `+` + datum.y : datum.y))}`}
                        />}
                    theme={VictoryTheme.material}>
                        <VictoryAxis
                            tickCount={5}
                            tickFormat={(x) => dayjs(x).format('DD MMM')} />
                        <VictoryAxis dependentAxis
                        tickValues={dataSpread}
                        domain={{y: spreadMin > spreadMax ? [spreadMax, spreadMin] :[spreadMin, spreadMax]}} />
                            
                        <VictoryLine data={spreadArray} style={{
                            data: {stroke: '#3d5a80'},
                            parent: { backgroundColor: "#fff"}
                        }} />
                    </VictoryChart>
                ) : chartType === 'spreadOdds' ? (
                    <VictoryChart
                    animate={{
                        duration: 500,
                        easing: 'linear'
                    }}
                    containerComponent={
                        <VictoryVoronoiContainer
                            labels={({ datum }) => `${datum.y}`}
                        />}
                    theme={VictoryTheme.material}>
                        <VictoryAxis
                            tickCount={5}
                            tickFormat={(x) => dayjs(x).format('DD MMM')} />
                        <VictoryAxis dependentAxis
                        tickValues={[0,1,2,3]}
                        domain={{y: [0, Math.round(spreadVigMax) +1]}} />
                            
                        <VictoryLine data={spreadVigArray} style={{
                            data: {stroke: '#3d5a80'},
                            parent: { backgroundColor: "#fff"}
                        }} />
                    </VictoryChart>

            ) : (
                <VictoryChart
                animate={{
                    duration: 500,
                    easing: 'linear'
                }}
                containerComponent={
                    <VictoryVoronoiContainer
                      labels={({ datum }) => `${datum.y}`}
                    />}
                    theme={VictoryTheme.material}>
                    <VictoryAxis
                        tickCount={5}
                        tickFormat={(x) => dayjs(x).format('DD MMM')} />
                        <VictoryAxis dependentAxis
                        tickValues={[0,1,2,3]}
                        domain={{y: [0, Math.round(totalVigMax) +1]}} />
                        <VictoryLine data={totalVigArray} style={{
                            data: {stroke: '#cc2936'},
                            parent: { backgroundColor: "#fff"}
                        }} />
                </VictoryChart>
            ))}
        </div>
    )
}

const BLUE_COLOR = "#00a3de";
const RED_COLOR = "#7c270b";

const styles = () => ({
    axisOne: {
        grid: {
          stroke: ({ tick }) =>
            tick === -10 ? "transparent" : "#ffffff",
          strokeWidth: 2
        },
        axis: { stroke: BLUE_COLOR, strokeWidth: 0 },
        ticks: { strokeWidth: 0 },
        tickLabels: {
          fill: BLUE_COLOR,
          fontFamily: "inherit",
          fontSize: 16
        }
      },
      labelOne: {
        fill: BLUE_COLOR,
        fontFamily: "inherit",
        fontSize: 12,
        fontStyle: "italic"
      },
      lineOne: {
        data: { stroke: BLUE_COLOR, strokeWidth: 4.5 }
      },
      axisOneCustomLabel: {
        fill: BLUE_COLOR,
        fontFamily: "inherit",
        fontWeight: 300,
        fontSize: 21
      },
    axisTwo: {
        axis: { stroke: RED_COLOR, strokeWidth: 0 },
        tickLabels: {
          fill: RED_COLOR,
          fontFamily: "inherit",
          fontSize: 16
        }
      },
      labelTwo: {
        textAnchor: "end",
        fill: RED_COLOR,
        fontFamily: "inherit",
        fontSize: 12,
        fontStyle: "italic"
      },
      lineTwo: {
        data: { stroke: RED_COLOR, strokeWidth: 4.5 }
      }
})


export default GameOddsChart;
