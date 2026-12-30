import { faRotate } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import type { Square } from 'chess.js';
import { Chess } from 'chess.js';
import {
  type DatabaseReference,
  type DataSnapshot,
  get,
  off,
  onValue,
  ref,
  set,
  update,
} from 'firebase/database';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import CopyToClipboard from '@/components/CopyToClipboard';
import Chessboard from '@/components/chessboard';
import { useAuthState } from '@/components/providers/auth';
import { Button } from '@/components/ui/button';
import { database } from '@/lib/firebase';
import { useSeo } from '@/lib/seo';
import type { ChessMove, GameData, PlayerColor, SquareStyles } from '@/types';

export const Route = createFileRoute('/$slug')({
  component: MultiplayerGame,
});

function MultiplayerGame() {
  const navigate = useNavigate();
  const { slug } = Route.useParams();
  useSeo({
    title: 'Chess Online: Online Multiplayer Game',
    description: 'Play a private game of chess with a friend in real time.',
    path: `/${slug}`,
    noindex: true,
  });
  const { user, loading } = useAuthState();
  const userId = user?.uid ?? null;

  const [gameData, setGameData] = useState<GameData | null>(null);
  const [fen, setFen] = useState(
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  );
  const [squareStyles, setSquareStyles] = useState<SquareStyles>({});
  const [color, setColor] = useState<PlayerColor>('w');
  const [isInitialized, setIsInitialized] = useState(false);

  const gameRef = useRef(new Chess());
  const gameDbRef = useRef<DatabaseReference | null>(null);
  // Ref so the Firebase listener always sees the latest fen without re-subscribing
  const fenRef = useRef(fen);
  useEffect(() => {
    fenRef.current = fen;
  }, [fen]);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!loading && !user) {
      toast.error('Please log in to play with friends.');
      navigate({ to: '/login' });
    }
  }, [loading, user, navigate]);

  // Initialize game from Firebase
  useEffect(() => {
    if (!slug || !userId || isInitialized) return;

    const initializeGame = async () => {
      try {
        gameDbRef.current = ref(database, `games/${slug}`);
        const snapshot = await get(gameDbRef.current);

        if (snapshot.exists()) {
          const data = snapshot.val() as GameData;
          setGameData(data);
          if (data.FEN) {
            gameRef.current.load(data.FEN);
            setFen(data.FEN);
          }
          if (data.createdBy === userId) {
            setColor('w');
          } else {
            setColor('b');
            if (!data.opponent) {
              await update(gameDbRef.current, { opponent: userId });
              toast.success('You joined the game and are ready to play!');
            }
          }
        } else {
          const newGame: GameData = {
            id: slug,
            FEN: gameRef.current.fen(),
            createdBy: userId,
            opponent: null,
          };
          await set(gameDbRef.current, newGame);
          setGameData(newGame);
          setColor('w');
          toast.info('Waiting for opponent to join the game...');
        }

        setIsInitialized(true);
      } catch (error) {
        console.error('Error initializing game:', error);
        toast.error('Failed to initialize game');
        navigate({ to: '/' });
      }
    };

    initializeGame();
  }, [slug, userId, isInitialized, navigate]);

  // Subscribe to real-time updates — stable, no fen in deps
  useEffect(() => {
    if (!gameDbRef.current || !isInitialized) return;

    const handleValueChange = (snapshot: DataSnapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.val() as GameData;
      setGameData(data);
      if (data.FEN && data.FEN !== fenRef.current) {
        gameRef.current.load(data.FEN);
        setFen(data.FEN);
      }
    };

    onValue(gameDbRef.current, handleValueChange);
    return () => {
      if (gameDbRef.current) off(gameDbRef.current);
    };
  }, [isInitialized]);

  const handleMove = useCallback(
    async (move: ChessMove) => {
      if (gameRef.current.turn() !== color) {
        toast.warning("It's not your turn!");
        return;
      }

      const isValidMove = gameRef.current
        .moves({ square: move.from as Square, verbose: true })
        .some((m) => m.to === move.to && m.from === move.from);

      if (!isValidMove) {
        toast.error('Invalid move! Please make a valid move.');
        return;
      }

      try {
        gameRef.current.move(move);
        setSquareStyles({});
        const newFen = gameRef.current.fen();
        setFen(newFen);

        if (gameDbRef.current && gameData) {
          const latest = (
            await get(gameDbRef.current)
          ).val() as GameData | null;
          await set(gameDbRef.current, {
            ...(latest ?? gameData),
            FEN: newFen,
          });
        }

        if (gameRef.current.isCheckmate()) {
          toast.success('Checkmate! You won!', {
            description: 'The game is over.',
          });
        } else if (gameRef.current.isDraw()) {
          toast.info('Draw!', { description: 'The game is a draw.' });
        } else if (gameRef.current.isCheck()) {
          toast.warning('Check!');
        }
      } catch (error) {
        console.error('Move error:', error);
        toast.error('Failed to make move');
      }
    },
    [color, gameData]
  );

  const handlePromotion = useCallback(
    (sourceSquare: string, targetSquare: string) => {
      const promotionPiece = prompt(
        'Choose a promotion piece (queen: q, rook: r, bishop: b, knight: n)',
        'q'
      );
      handleMove({
        from: sourceSquare,
        to: targetSquare,
        promotion: promotionPiece || 'q',
      });
    },
    [handleMove]
  );

  const onMouseOverSquare = useCallback(
    (square: string) => {
      if (gameRef.current.turn() !== color) return;
      const moves = gameRef.current.moves({
        square: square as Square,
        verbose: true,
      });
      if (moves.length === 0) return;
      const newStyles: SquareStyles = {
        [square]: {
          background:
            'radial-gradient(circle, rgba(255,255,255,0.3) 36%, transparent 40%)',
          borderRadius: '50%',
        },
      };
      for (const move of moves) {
        newStyles[move.to] = {
          background:
            'radial-gradient(circle, rgba(0,0,0,0.2) 36%, transparent 40%)',
          borderRadius: '50%',
        };
      }
      setSquareStyles(newStyles);
    },
    [color]
  );

  const onMouseOutSquare = useCallback(() => setSquareStyles({}), []);

  const handleResetClick = useCallback(async () => {
    if (!gameDbRef.current || !gameData) return;
    setSquareStyles({});
    gameRef.current.reset();
    const newFen = gameRef.current.fen();
    setFen(newFen);
    try {
      const latest = (await get(gameDbRef.current)).val() as GameData | null;
      await set(gameDbRef.current, { ...(latest ?? gameData), FEN: newFen });
      toast.info('Game has been reset');
    } catch (error) {
      console.error('Reset error:', error);
      toast.error('Failed to reset game');
    }
  }, [gameData]);

  if (loading || !userId || !isInitialized) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Loading game...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <div className="w-full px-2 py-2 sm:px-4 sm:py-3 shrink-0">
        <h1 className="text-lg sm:text-xl font-bold text-center mb-1 sm:mb-2">
          Online Multiplayer
        </h1>
        <div className="text-center text-xs sm:text-sm text-muted-foreground mb-1">
          {color === 'w' ? 'Playing as White' : 'Playing as Black'}
        </div>
        {gameData && !gameData.opponent && color === 'w' && (
          <div className="text-center">
            <p className="text-yellow-500 text-xs sm:text-sm animate-pulse">
              Waiting for opponent...
            </p>
          </div>
        )}
      </div>

      <div className="flex-1 flex items-center justify-center px-2 sm:px-4 py-2 overflow-hidden">
        <div className="w-full aspect-square max-w-[90vmin]">
          <Chessboard
            fen={fen}
            squareStyles={squareStyles}
            onMouseOverSquare={onMouseOverSquare}
            onMouseOutSquare={onMouseOutSquare}
            onDrop={(move) => {
              const piece = gameRef.current.get(move.sourceSquare as Square);
              const isPromotion =
                piece?.type === 'p' &&
                ((move.sourceSquare[1] === '7' &&
                  move.targetSquare[1] === '8') ||
                  (move.sourceSquare[1] === '2' &&
                    move.targetSquare[1] === '1'));
              if (isPromotion) {
                handlePromotion(move.sourceSquare, move.targetSquare);
              } else {
                handleMove({ from: move.sourceSquare, to: move.targetSquare });
              }
            }}
          />
        </div>
      </div>

      <div className="w-full px-2 py-2 sm:px-4 sm:py-3 shrink-0">
        <div className="flex flex-col items-center gap-2">
          <CopyToClipboard link={`/${slug}`} />
          <Button
            onClick={handleResetClick}
            variant="outline"
            size="sm"
            className="text-xs sm:text-sm"
          >
            <FontAwesomeIcon icon={faRotate} className="mr-2" />
            Reset Game
          </Button>
        </div>
      </div>
    </div>
  );
}
