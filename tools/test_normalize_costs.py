import unittest
from normalize_costs import audit, normalize, number

def row(fields, offset=0):
    return {'revision':'30599','offset':offset,'line':1,'title':'Synthetic','fields':fields}

def base(*args):
    return ['Example','5','1.3','class','exponential','60','Topaz Bar','Topaz Bar',*args]

class NormalizerTests(unittest.TestCase):
    def test_suffix(self):
        self.assertEqual(number('2.5k'),2500)
        self.assertEqual(number('1.2qi'),1.2e18)
        with self.assertRaises(ValueError): number('2+3')
    def test_vector(self):
        r=normalize(row(base('50','Obsidian Bar','Obsidian Bar','overrideLevel=2=78:65','overrideScaling=3=2','rounding=round')))
        self.assertEqual(r['status'],'normalized-price-only')
        self.assertFalse(r['executablePurchase'])
        self.assertEqual(r['costs'][1]['overrideLevel'][2],65)
        self.assertEqual(r['overrideScaling'][3],2)
    def test_dynamic(self):
        f=base(); f[1]='{{GetWorkshopCap|20}}'
        self.assertEqual(normalize(row(f))['cap'],{'operator':'explicitWorkshopCapBonus','base':20})
    def test_currency_override(self):
        r=normalize(row(base('overrideCostType=2=Obsidian Bar')))
        self.assertEqual(r['overrideCostType'][2],'Obsidian Bar')
    def test_rejected(self):
        for f in [base('formula=evil()'),base('useArchaeologyNumberFormatting=true'),base('overrideLevel=2=78:65'),base('overrideLevel=6=80'),base('rounding=fake'),base('maxCost=2k')]:
            self.assertEqual(normalize(row(f))['status'],'unsupported')
    def test_audit(self):
        a=audit({'sha256':'synthetic','cost_tables':[row(base()),row(base('formula=x'),1)]})
        self.assertEqual(a['normalizedPriceOnly'],1)
        self.assertEqual(a['unsupported'],1)
        with self.assertRaises(ValueError):audit({'sha256':'synthetic','cost_tables':[row(base()),row(base())]})

if __name__=='__main__':
    unittest.main()
