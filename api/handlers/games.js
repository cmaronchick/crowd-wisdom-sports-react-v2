const ky = require('ky-universal');

const apiHost = ky.create({prefixUrl: `https://3tsywitgn8.execute-api.us-west-2.amazonaws.com/dev/`})
const { callOptions } = require('../utils');
const {getSport} = require('./sport');

function conditionalFetch(sport, year, season, gameWeek) {
  console.log('conditionalFetch called with:', { sport, year, season, gameWeek });
    if (!sport || !year || !season || !gameWeek) {
        // Example async operation (simulated with setTimeout)
        return getSport()
            .then(sportResponse => {
              
                const { sport, year, season, week } = sportResponse.data;
                console.log('conditionalFetch fetched sport data:', { sport, year, season, gameWeek: week });
                return Promise.resolve({ sport, year, season, gameWeek: week });
            })
            .then((sport) => {
              console.log('conditionalFetch calling getGameWeek with sport:', sport);
              return getGameWeek(sport)
            })
            .catch(error => {
                console.error('Error fetching sport data:', error);
                return Promise.reject(error);
            });
    } else {
        // Return an already-resolved Promise
        return Promise.resolve({ sport, year, season, gameWeek });
    }
}
const getGameWeek = (req, res) => {
    const callOptionsObject = callOptions(req.headers.authorization);
    const anonString = callOptionsObject.anonString;
    const getOptions = callOptionsObject.callOptions;
      return apiHost.get(`${req.params.sport}/week`, getOptions)
      .then((gameWeekResponse) => {
          return gameWeekResponse.json()
      })
      .then(gameWeekResponseData => {
        console.log('gameWeekResponseData', gameWeekResponseData)
        return res.status(200).json({ data: gameWeekResponseData })
      })
      .catch(gameWeekResponseError => {
          console.log('api index 38 gameWeekResponseError: ', gameWeekResponseError)
          return res.status(500).json({ message: 'Something went wrong.'})
      })

}

const getGame = async (req, res) => {
    const { compareUsername } = req.query;
    const { sport, year, season, gameWeek, gameId } = req.params;
    const callOptionsObject = callOptions(req.headers.authorization);
    const anonString = callOptionsObject.anonString;
    const getOptions = callOptionsObject.callOptions;

    try {
      const gamesUrl = `https://3tsywitgn8.execute-api.us-west-2.amazonaws.com/dev/${sport}/${year}/${season}/${gameWeek}/games${anonString}${compareUsername ? `?compareUsername=${compareUsername}` : ''}`;
      const gameWeekResponse = await ky.get(gamesUrl, getOptions);
      const gameWeekResponseJSON = await gameWeekResponse.json();
      const games = Array.isArray(gameWeekResponseJSON?.games) ? gameWeekResponseJSON.games : [];
      const selectedGame = games.find((game) => String(game.gameId) === String(gameId)) || null;

      if (!selectedGame) {
        return res.status(404).json({ game: null, message: 'Game not found' });
      }

      return res.status(200).json({ game: selectedGame });
    } catch (gameResponseError) {
        console.log('gameResponseError: ', gameResponseError)
        return res.status(500).json({ message: gameResponseError.message || gameResponseError })
    }
}

const getGamesByGameWeek = (req, res) => {
    console.log('api index 57 query', req.params, req.url)
    const { sport, year, season, gameWeek } = req.params
    const callOptionsObject = callOptions(req.headers.authorization);
    const anonString = callOptionsObject.anonString;
    const getOptions = callOptionsObject.callOptions;
    

    return conditionalFetch(sport, year, season, gameWeek)
      .then(({sport, year, season, gameWeek}) => {
        // console.log('conditionalFetch resolved, proceeding to fetch games with args:', { sport, year, season, gameWeek });
        return apiHost.get(`${sport}/${year}/${season}/${gameWeek}/games${anonString}${req.query && req.query.compareUsername ? `?compareUsername=${req.query.compareUsername}` : ''}`, getOptions)
      })
      .then((gamesResponse) => {
        // console.log('gamesResponse received:', gamesResponse);
          return gamesResponse.json()
      })
      .then(gamesResponse => {
        // console.log({gamesResponse});
        const gamesResponseObjs = gamesResponse.games.reduce((obj, game) => {
          obj[game.gameId] = game;
          return obj;
        }, {});
        return res.status(200).json({ games: gamesResponseObjs, gameResults: gamesResponse.gameResults});
      })
      .catch(async (getGamesError) => {
          console.log('api index 65: ', getGamesError)
          if (getGamesError.response) {
              getGamesError = await getGamesError.response.json()
          }
          return res.status(500).json({ message: getGamesError})
      });
}

const submitPrediction = (req, res) => {
    console.log('api/index 69 req.body: ', req.body)
    return ky.post(`https://3tsywitgn8.execute-api.us-west-2.amazonaws.com/dev/predictions`, {
      headers: {
        Authorization: req.headers.authorization,
        'Content-type': 'application/json'
      },
      body: JSON.stringify(req.body)
    })
    .then(predictionResponse => {
      //let predictionJSON = await predictionResponse.json()
      console.log({predictionResponse: predictionResponse})
      return res.status(200).json({ prediction: predictionResponse } )
    })
    .catch(predictionError => {
      console.log('predictionError: ', predictionError)
      return res.status(500).json({ message: predictionError})
    })
}

const submitGameUpdate = (req, res) => {
  return ky.post(`https://3tsywitgn8.execute-api.us-west-2.amazonaws.com/dev/gameupdate`, {
    headers: {
      Authorization: req.headers.authorization,
      'Content-type': 'application/json'
    },
    body: JSON.stringify(req.body)
  })
  .then(gameUpdateResponse => {
    //let predictionJSON = await predictionResponse.json()
    console.log({gameUpdateResponse})
    return res.status(200).json({ gameUpdate: gameUpdateResponse } )
  })
  .catch(gameUpdateError => {
    console.log('gameUpdateError: ', gameUpdateError)
    return res.status(500).json({ message: gameUpdateError})
  })

}

const getOddsMovement = (req, res) => {
  const { sport, year, season, gameWeek } = req.params
  return ky.get(`https://3tsywitgn8.execute-api.us-west-2.amazonaws.com/dev/${sport}/${year}/${season}/${gameWeek}/games/live`)
  .then(oddsMovementResponse => {
    return oddsMovementResponse.json()
  })
  .then(oddsMovementJSON => {
    return res.status(200).json({ ...oddsMovementJSON } )
  })
  .catch(oddsMovementError => {
    console.log('oddsMovementError: ', oddsMovementError)
    return res.status(500).json({ message: oddsMovementError})
  })

}

module.exports = { getGameWeek, getGame, getGamesByGameWeek, submitPrediction, getOddsMovement, submitGameUpdate }