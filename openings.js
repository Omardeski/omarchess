// Curated ECO Opening Book with Arabic + English names for Book-move detection and display
const OPENINGS = [
  // Open Games (1.e4 e5)
  { eco: 'C50', name: 'Italian Game', nameAr: 'الافتتاح الإيطالي', moves: 'e4 e5 Nf3 Nc6 Bc4' },
  { eco: 'C53', name: 'Italian Game: Giuoco Piano', nameAr: 'الافتتاح الإيطالي: اللعبة الهادئة', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' },
  { eco: 'C54', name: 'Italian Game: Giuoco Pianissimo', nameAr: 'الافتتاح الإيطالي الهادئ جداً', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3' },
  { eco: 'C51', name: 'Evans Gambit', nameAr: 'غامبت إيفانز', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4' },
  { eco: 'C55', name: 'Two Knights Defense', nameAr: 'دفاع الحصانين', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  { eco: 'C57', name: 'Fried Liver / Two Knights Attack', nameAr: 'هجوم دفاع الحصانين (الكبد المقلي)', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5' },
  { eco: 'C60', name: 'Ruy Lopez (Spanish Opening)', nameAr: 'افتتاح روي لوبيز (الإسباني)', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', nameAr: 'روي لوبيز: دفاع برلين', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  { eco: 'C70', name: 'Ruy Lopez: Morphy Defense', nameAr: 'روي لوبيز: دفاع مورفي', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4' },
  { eco: 'C78', name: 'Ruy Lopez: Closed Morphy', nameAr: 'روي لوبيز: دفاع مورفي المغلق', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O' },
  { eco: 'C68', name: 'Ruy Lopez: Exchange Variation', nameAr: 'روي لوبيز: تفريع التبادل', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6' },
  { eco: 'C45', name: 'Scotch Game', nameAr: 'الافتتاح الاسكتلندي', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  { eco: 'C44', name: 'Scotch Gambit', nameAr: 'غامبت اسكتلندا', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Bc4' },
  { eco: 'C46', name: 'Three Knights / Four Knights Game', nameAr: 'افتتاح الأحصنة الأربعة', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { eco: 'C42', name: "Petrov's Defense", nameAr: 'دفاع بتروف (الروسي)', moves: 'e4 e5 Nf3 Nf6' },
  { eco: 'C41', name: 'Philidor Defense', nameAr: 'دفاع فيليدور', moves: 'e4 e5 Nf3 d6' },
  { eco: 'C41', name: 'Philidor Defense: Opera Game Line', nameAr: 'دفاع فيليدور (خط الأوبرا)', moves: 'e4 e5 Nf3 d6 d4 Bg4' },
  { eco: 'C30', name: "King's Gambit", nameAr: 'غامبت الملك', moves: 'e4 e5 f4' },
  { eco: 'C33', name: "King's Gambit Accepted", nameAr: 'غامبت الملك المقبول', moves: 'e4 e5 f4 exf4' },
  { eco: 'C25', name: 'Vienna Game', nameAr: 'افتتاح فيينا', moves: 'e4 e5 Nc3' },
  { eco: 'C29', name: 'Vienna Gambit', nameAr: 'غامبت فيينا', moves: 'e4 e5 Nc3 Nf6 f4' },
  { eco: 'C23', name: "Bishop's Opening", nameAr: 'افتتاح الفيل', moves: 'e4 e5 Bc4' },
  { eco: 'C21', name: 'Center Game / Danish Gambit', nameAr: 'الافتتاح المركزي / غامبت الدنمارك', moves: 'e4 e5 d4 exd4' },
  { eco: 'C20', name: "King's Pawn Game", nameAr: 'افتتاح بيدق الملك', moves: 'e4 e5' },

  // Semi-Open Games (1.e4 ...)
  { eco: 'B20', name: 'Sicilian Defense', nameAr: 'الدفاع الصقلي', moves: 'e4 c5' },
  { eco: 'B23', name: 'Sicilian Defense: Closed', nameAr: 'الدفاع الصقلي المغلق', moves: 'e4 c5 Nc3' },
  { eco: 'B22', name: 'Sicilian Defense: Alapin', nameAr: 'الدفاع الصقلي: ألابين', moves: 'e4 c5 c3' },
  { eco: 'B21', name: 'Sicilian Defense: Smith-Morra Gambit', nameAr: 'الصقلي: غامبت سميث-مورا', moves: 'e4 c5 d4 cxd4 c3' },
  { eco: 'B30', name: 'Sicilian Defense: Rossolimo', nameAr: 'الدفاع الصقلي: روسوليمو', moves: 'e4 c5 Nf3 Nc6 Bb5' },
  { eco: 'B33', name: 'Sicilian Defense: Sveshnikov', nameAr: 'الدفاع الصقلي: سفيشنيكوف', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5' },
  { eco: 'B40', name: 'Sicilian Defense: Open', nameAr: 'الدفاع الصقلي المفتوح', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4' },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf', nameAr: 'الدفاع الصقلي: نايدورف', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },
  { eco: 'B70', name: 'Sicilian Defense: Dragon', nameAr: 'الدفاع الصقلي: التنين', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6' },
  { eco: 'B60', name: 'Sicilian Defense: Richter-Rauzer', nameAr: 'الدفاع الصقلي: ريشتر-راوزر', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5' },
  { eco: 'B50', name: 'Sicilian Defense: Classical', nameAr: 'الدفاع الصقلي الكلاسيكي', moves: 'e4 c5 Nf3 d6' },
  { eco: 'C00', name: 'French Defense', nameAr: 'الدفاع الفرنسي', moves: 'e4 e6' },
  { eco: 'C02', name: 'French Defense: Advance', nameAr: 'الدفاع الفرنسي: تفريع التقدم', moves: 'e4 e6 d4 d5 e5' },
  { eco: 'C01', name: 'French Defense: Exchange', nameAr: 'الدفاع الفرنسي: تفريع التبادل', moves: 'e4 e6 d4 d5 exd5 exd5' },
  { eco: 'C15', name: 'French Defense: Winawer', nameAr: 'الدفاع الفرنسي: فينافير', moves: 'e4 e6 d4 d5 Nc3 Bb4' },
  { eco: 'C11', name: 'French Defense: Classical', nameAr: 'الدفاع الفرنسي الكلاسيكي', moves: 'e4 e6 d4 d5 Nc3 Nf6' },
  { eco: 'C03', name: 'French Defense: Tarrasch', nameAr: 'الدفاع الفرنسي: تاراش', moves: 'e4 e6 d4 d5 Nd2' },
  { eco: 'B10', name: 'Caro-Kann Defense', nameAr: 'دفاع كارو-كان', moves: 'e4 c6' },
  { eco: 'B12', name: 'Caro-Kann Defense: Advance', nameAr: 'دفاع كارو-كان: التقدم', moves: 'e4 c6 d4 d5 e5' },
  { eco: 'B13', name: 'Caro-Kann Defense: Exchange', nameAr: 'دفاع كارو-كان: التبادل', moves: 'e4 c6 d4 d5 exd5 cxd5' },
  { eco: 'B18', name: 'Caro-Kann Defense: Classical', nameAr: 'دفاع كارو-كان الكلاسيكي', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  { eco: 'B01', name: 'Scandinavian Defense', nameAr: 'الدفاع الإسكندنافي', moves: 'e4 d5' },
  { eco: 'B07', name: 'Pirc Defense', nameAr: 'دفاع بيرتس', moves: 'e4 d6 d4 Nf6 Nc3 g6' },
  { eco: 'B06', name: 'Modern Defense', nameAr: 'الدفاع الحديث', moves: 'e4 g6' },
  { eco: 'B02', name: "Alekhine's Defense", nameAr: 'دفاع أليخين', moves: 'e4 Nf6' },

  // Closed Games (1.d4 d5)
  { eco: 'D00', name: "Queen's Pawn Game", nameAr: 'افتتاح بيدق الوزير', moves: 'd4 d5' },
  { eco: 'D02', name: 'London System', nameAr: 'نظام لندن', moves: 'd4 d5 Nf3 Nf6 Bf4' },
  { eco: 'D00', name: 'London System', nameAr: 'نظام لندن', moves: 'd4 d5 Bf4' },
  { eco: 'D06', name: "Queen's Gambit", nameAr: 'غامبت الوزير', moves: 'd4 d5 c4' },
  { eco: 'D20', name: "Queen's Gambit Accepted", nameAr: 'غامبت الوزير المقبول', moves: 'd4 d5 c4 dxc4' },
  { eco: 'D30', name: "Queen's Gambit Declined", nameAr: 'غامبت الوزير المرفوض', moves: 'd4 d5 c4 e6' },
  { eco: 'D35', name: "Queen's Gambit Declined: Exchange", nameAr: 'غامبت الوزير المرفوض: التبادل', moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5' },
  { eco: 'D10', name: 'Slav Defense', nameAr: 'الدفاع السلافي', moves: 'd4 d5 c4 c6' },
  { eco: 'D43', name: 'Semi-Slav Defense', nameAr: 'الدفاع شبه السلافي', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6' },
  { eco: 'E00', name: 'Catalan Opening', nameAr: 'الافتتاح الكتالوني', moves: 'd4 Nf6 c4 e6 g3' },

  // Indian Defenses (1.d4 Nf6)
  { eco: 'A45', name: 'Indian Defense', nameAr: 'الدفاع الهندي', moves: 'd4 Nf6' },
  { eco: 'E60', name: "King's Indian Defense", nameAr: 'الدفاع الهندي للملك', moves: 'd4 Nf6 c4 g6 Nc3 Bg7' },
  { eco: 'D80', name: 'Grünfeld Defense', nameAr: 'دفاع غرونفيلد', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { eco: 'D92', name: 'Grünfeld Defense (Game of the Century)', nameAr: 'دفاع غرونفيلد', moves: 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', nameAr: 'الدفاع النيمزو-هندي', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { eco: 'E12', name: "Queen's Indian Defense", nameAr: 'الدفاع الهندي للوزير', moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { eco: 'A60', name: 'Benoni Defense', nameAr: 'دفاع بينوني', moves: 'd4 Nf6 c4 c5 d5' },
  { eco: 'A57', name: 'Benko Gambit', nameAr: 'غامبت بينكو', moves: 'd4 Nf6 c4 c5 d5 b5' },
  { eco: 'A80', name: 'Dutch Defense', nameAr: 'الدفاع الهولندي', moves: 'd4 f5' },
  { eco: 'A45', name: 'Trompowsky Attack', nameAr: 'هجوم ترومبوفسكي', moves: 'd4 Nf6 Bg5' },

  // Flank Openings
  { eco: 'A10', name: 'English Opening', nameAr: 'الافتتاح الإنجليزي', moves: 'c4' },
  { eco: 'A20', name: 'English Opening: Reversed Sicilian', nameAr: 'الافتتاح الإنجليزي: صقلي معكوس', moves: 'c4 e5' },
  { eco: 'A30', name: 'English Opening: Symmetrical', nameAr: 'الافتتاح الإنجليزي المتماثل', moves: 'c4 c5' },
  { eco: 'A04', name: 'Réti Opening', nameAr: 'افتتاح ريتي', moves: 'Nf3' },
  { eco: 'A06', name: 'Réti Opening: Classical', nameAr: 'افتتاح ريتي', moves: 'Nf3 d5' },
  { eco: 'A02', name: "Bird's Opening", nameAr: 'افتتاح بيرد', moves: 'f4' },
  { eco: 'A01', name: "Nimzo-Larsen Attack", nameAr: 'هجوم نيمزو-لارسن', moves: 'b3' },
  { eco: 'B07', name: 'Pirc Defense: Austrian / Kasparov Immortal', nameAr: 'دفاع بيرتس', moves: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2' },
];

/**
 * Find the deepest matching opening for a list of SAN moves.
 * Returns { eco, name, nameAr, bookPlies }
 */
function detectOpening(sanMoves) {
  let bestMatch = null;
  let maxMatchedPlies = 0;

  for (const op of OPENINGS) {
    const seq = op.moves.split(' ');
    if (seq.length > sanMoves.length) continue;
    let matched = true;
    for (let i = 0; i < seq.length; i++) {
      // Strip check/mate symbols (+/#) when comparing
      const a = sanMoves[i].replace(/[+#?!]/g, '');
      const b = seq[i].replace(/[+#?!]/g, '');
      if (a !== b) {
        matched = false;
        break;
      }
    }
    if (matched && seq.length > maxMatchedPlies) {
      maxMatchedPlies = seq.length;
      bestMatch = {
        eco: op.eco,
        name: op.name,
        nameAr: op.nameAr,
        bookPlies: seq.length,
      };
    }
  }

  if (!bestMatch) {
    return {
      eco: 'A00',
      name: 'Uncommon Opening',
      nameAr: 'افتتاح غير تقليدي',
      bookPlies: 0,
    };
  }
  return bestMatch;
}

module.exports = { detectOpening, OPENINGS };
