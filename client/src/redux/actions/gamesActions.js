import { LOADING_GAMES,
    SET_GAMES,
    LOADING_GAME,
    SET_GAME,
    SET_PREDICTIONS,
    TOGGLE_ODDS_CHART_TYPE,
    SET_ODDS_MOVEMENT,
    LOADING_ODDS_MOVEMENT,
    SET_ERRORS,
    CLEAR_ERRORS,
    LOADING_ODDS,
    SET_GAME_ODDS
} from '../types'

import { Auth } from '@aws-amplify/auth'
import ky from 'ky/umd'
import store from '../store';
import { getCrowdResults } from './leaderboardActions'
import { fetchWagers } from './predictionsActions'

const apiHost = ky.create({prefixUrl: process.env.NODE_ENV === 'development' ? 'http://localhost:5001/api/' : 'https://app.stakehousesports.com/api/'})
const AUTH_SESSION_TIMEOUT_MS = 5000

const getAuthOptions = async () => {
    try {
        const currentSession = await Promise.race([
            Auth.currentSession(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Auth session timeout')), AUTH_SESSION_TIMEOUT_MS))
        ])
        const IdToken = await currentSession.getIdToken().getJwtToken()
        return {
            headers: {
                Authorization: IdToken
            }
        }
    } catch (getGamesUserSessionError) {
        console.log('getGamesUserSessionError', getGamesUserSessionError)
        return {}
    }
}

const normalizeRequestError = async (error) => {
    if (error.response) {
        try {
            return await error.response.json()
        } catch (responseParseError) {
            console.log('responseParseError', responseParseError)
        }
    }

    return {
        name: error.name,
        message: error.message
    }
}

const normalizeGameOddsHistory = (game) => {
    if (!game || typeof game !== 'object') {
        return game
    }

    const odds = game.odds || {}
    if (Array.isArray(odds.history) && odds.history.length > 0) {
        return game
    }

    const currentLines = game.currentLines || {}
    const historyMap = new Map()
    const addLine = (line, type) => {
        if (!line || typeof line !== 'object') {
            return
        }

        const rawDate = line.datetime || line.date || line.timestamp
        if (rawDate === undefined || rawDate === null || rawDate === '') {
            return
        }

        const isoDate = new Date(Number(rawDate) || rawDate).toISOString()
        if (!Number.isFinite(new Date(isoDate).getTime())) {
            return
        }

        const record = historyMap.get(isoDate) || {
            date: isoDate,
            spread: '',
            spreadOdds: '',
            total: '',
            totalOdds: ''
        }

        const spreadValue = Number(line['spread / total'])
        const oddsValue = Number(line['american odds'])

        if (type === 'spread' && Number.isFinite(spreadValue)) {
            record.spread = spreadValue
        }
        if (type === 'spread' && Number.isFinite(oddsValue)) {
            record.spreadOdds = oddsValue
        }
        if (type === 'total' && Number.isFinite(spreadValue)) {
            record.total = spreadValue
        }
        if (type === 'total' && Number.isFinite(oddsValue)) {
            record.totalOdds = oddsValue
        }

        historyMap.set(isoDate, record)
    }

    ;(Array.isArray(currentLines.spread) ? currentLines.spread : []).forEach((line) => addLine(line, 'spread'))
    ;(Array.isArray(currentLines.total) ? currentLines.total : []).forEach((line) => addLine(line, 'total'))

    const history = Array.from(historyMap.values()).sort((a, b) => new Date(a.date) - new Date(b.date))
    if (history.length === 0) {
        return game
    }

    return {
        ...game,
        odds: {
            ...odds,
            history
        }
    }
}

export const fetchGameWeekGames = (sport, year, season, gameWeek) => async (dispatch) => {

    dispatch({
        type: LOADING_GAMES
    })

    const getOptions = await getAuthOptions()
    if (!sport || !year || !season || !gameWeek) {
        console.log('fetchGameWeekGames missing parameters', { sport, year, season, gameWeek })
        dispatch({
            type: SET_GAMES,
            payload: {
                games: {}
            }
        })
        return
    }
    try {
        console.log(`fetchGameWeekGames: ${sport}/${year}/${season}/${gameWeek}`, getOptions)
        let gameWeekGames
        try {
            gameWeekGames = await apiHost.get(`${sport}/games/${year}/${season}/${gameWeek}`, getOptions).json()
        } catch (getGameWeekGamesError) {
            if (getGameWeekGamesError && getGameWeekGamesError.name === 'TimeoutError' && getOptions && getOptions.headers) {
                console.log('fetchGameWeekGames timed out with auth, retrying without auth header')
                gameWeekGames = await apiHost.get(`${sport}/games/${year}/${season}/${gameWeek}`).json()
            } else {
                throw getGameWeekGamesError
            }
        }
        dispatch({
            type: SET_GAMES,
            payload: gameWeekGames
        })
        if (Object.keys(gameWeekGames).length > 0) {
            dispatch(getCrowdResults(sport, year, season, gameWeek))
            dispatch(setGamePredictions(gameWeekGames.games))
            dispatch(getWeeklyOddsMovement(sport, year, season, gameWeek))
            // window.history.pushState({ sport, year, season, gameWeek }, `${sport}: ${year} / ${season} / Week ${gameWeek}`, `/${sport}/games/${year}/${season}/${gameWeek}`)
        }


    } catch (getGameWeekGamesError) {
        const normalizedError = await normalizeRequestError(getGameWeekGamesError)
        dispatch({
            type: SET_GAMES,
            payload: {
                games: {}
            }
        })
        console.log('getGameWeekGamesError', normalizedError)
        dispatch({
            type: SET_ERRORS,
            payload: normalizedError
        })
    }
  };

  export const setGamePredictions = (games) => (dispatch) => {
      let gamePredictions = {}
      Object.keys(games).forEach(gameId => {
        let prediction = games[gameId].prediction
        if (prediction) {
            gamePredictions[gameId] = {
                ...prediction
            }
        }
    })
      dispatch({
          type: SET_PREDICTIONS,
          payload: {
              type: 'user',
              name: store.getState().user.attributes.preferred_username,
              ...gamePredictions
          }
      })
      const { year, season, week } = store.getState().sport.gameWeekData
      const sport = store.getState().sport.sport
      dispatch(fetchWagers({ sport, year, season, week }))
  }

  export const fetchGame = (sport, year, season, gameWeek, gameId, compareUsername) => async (dispatch) => {
    if (!sport || !year || !season || !gameWeek || !gameId) {
        console.log('fetchGame missing parameters', { sport, year, season, gameWeek, gameId })
        dispatch({
            type: SET_GAME,
            payload: { game: null }
        })
        return
    }

    dispatch({
        type: LOADING_GAME
    })
    const getOptions = await getAuthOptions()

    try {
        const getGameResponse = await apiHost.get(`${sport}/games/${year}/${season}/${gameWeek}/game/${gameId}`, getOptions).json()
        const parsedGame = getGameResponse && getGameResponse.game ? getGameResponse.game : getGameResponse

        if (!parsedGame || !parsedGame.gameId) {
            console.log('fetchGame response missing game data', getGameResponse)
            dispatch({
                type: SET_GAME,
                payload: { game: null }
            })
            return
        }

        const normalizedGame = normalizeGameOddsHistory(parsedGame)
        normalizedGame.oddsChartType = 'spread'
        dispatch({
            type: SET_GAME,
            payload: { game: normalizedGame }
        })
        if (store.getState().games.loadingGames) {
            dispatch(fetchGameWeekGames(sport, year, season, gameWeek))
        }
    } catch (getGameError) {
        const normalizedError = await normalizeRequestError(getGameError)
        console.log('getGameError', normalizedError)
        dispatch({
            type: SET_GAME,
            payload: { game: null }
        })
        dispatch({
            type: SET_ERRORS,
            payload: normalizedError
        })
    }
    // return apiHost.get(`/api/${sport}/games/${year}/${season}/${gameWeek}/${gameId}${compareUsername ? `?compareUsername=${compareUsername}` : ''}`, getOptionsObj.callOptions)
    // .then(resp => resp.data);
  }

  export const toggleOddsChartType = () => (dispatch) => {
      dispatch({
          type: TOGGLE_ODDS_CHART_TYPE
      })
  }

  export const getWeeklyOddsMovement = (sport, year, season, week) => async (dispatch) => {
      dispatch({
          type: LOADING_ODDS_MOVEMENT
      })
      try {
          const oddsMovement = await apiHost.get(`${sport}/games/${year}/${season}/${week}/live`).json()
          console.log('oddsMovement', oddsMovement)
          
          dispatch({
              type: SET_ODDS_MOVEMENT,
              payload: oddsMovement.games?.Items ? oddsMovement.games.Items.reduce((acc, game) => {
                  acc[game.gameId] = game
                  return acc
              }, {}) : []
          })
      } catch (getOddsMovementError) {
          console.log('getOddsMovementError', getOddsMovementError)
      }
  }

  export const fetchCurrentLines = (sport, year, season, gameWeek, gameId, awayTeamId, homeTeamId) => async (dispatch) => {
    console.log('fetchCurrentLines', sport, year, season, gameWeek, gameId, awayTeamId, homeTeamId)
      dispatch({
          type: LOADING_ODDS,
          payload: {
              gameId
          }
      })
      if (!awayTeamId || !homeTeamId) {
          return;
      }
      try {
          let getOptions = {}
          try {
              let currentSession = await Auth.currentSession()
              let IdToken = await currentSession.getIdToken().getJwtToken()
              getOptions = {
                  headers: {
                      Authorization: IdToken
                  }
              }
          } catch (authError) {
              // Ignore auth error for anonymous view if applicable
          }
          
          let getCurrentLinesResponseJSON = await apiHost.get(`${sport}/games/${year}/${season}/${gameWeek}/game/${gameId}/currentlines?awayTeamId=${awayTeamId}&homeTeamId=${homeTeamId}`, getOptions).json()
                                                            //'/:sport/games/:year/:season/:gameWeek/game/:gameId/currentlines'
          
          let gameOdds = { ...store.getState().games.games }
          let gameObj = {}
          if (gameOdds[gameId]) {
              gameOdds[gameId] = { ...gameOdds[gameId], currentLines: getCurrentLinesResponseJSON.lines }
              gameObj = gameOdds[gameId]
          }
          dispatch({
              type: SET_GAME_ODDS,
              payload: {
                  games: gameOdds,
                  gameId: gameId,
                  currentLines: getCurrentLinesResponseJSON.lines
              }
          })
          return gameObj
      } catch (getCurrentLinesError) {
          console.log('getCurrentLinesError', gameId, getCurrentLinesError)
          dispatch({
              type: SET_ERRORS,
              payload: getCurrentLinesError
          })
      }
  }