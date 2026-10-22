"""Exercise the production route without connecting to a real database."""
import ast
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import Mock


class SubmissionSortingTests(unittest.TestCase):
    def setUp(self):
        source = ast.parse(Path(__file__).with_name('app.py').read_text(encoding='utf-8'))
        route = next(node for node in source.body
                     if isinstance(node, ast.FunctionDef) and node.name == 'get_submissions')
        route.decorator_list = []
        self.collection = Mock()
        self.collection.count_documents.return_value = 37
        self.collection.aggregate.return_value = []
        self.request = SimpleNamespace(method='GET', args={})
        namespace = {
            'request': self.request, 'jsonify': lambda value: value,
            'check_mongodb_connection': lambda: True,
            'submissions_collection': self.collection, 'logger': Mock(),
        }
        exec(compile(ast.Module(body=[route], type_ignores=[]), 'app.py', 'exec'), namespace)
        self.route = namespace['get_submissions']

    def test_all_sort_orders_precede_pagination_on_every_page(self):
        for order in ('a-z', 'z-a', 'newest', 'oldest'):
            direction = -1 if order in ('z-a', 'newest') else 1
            for page in (1, 2, 4):
                with self.subTest(order=order, page=page):
                    self.request.args = {'sort': order, 'page': str(page), 'limit': '10'}
                    response = self.route()
                    self.assertEqual(response['pagination']['total'], 37)
                    pipeline = self.collection.aggregate.call_args.args[0]
                    expected = ({'_sortSurname': direction, '_sortFirstName': direction, '_id': direction}
                                if order in ('a-z', 'z-a') else
                                {'_sortDate': direction, 'submittedAt': direction, '_id': direction})
                    self.assertEqual(pipeline[2], {'$sort': expected})
                    self.assertEqual(pipeline[3], {'$skip': (page - 1) * 10})
                    self.assertEqual(pipeline[4], {'$limit': 10})
                    for field in ('Surname', 'FirstName'):
                        original = field[0].lower() + field[1:]
                        self.assertEqual(pipeline[1]['$addFields']['_sort' + field],
                                         {'$trim': {'input': {'$ifNull': ['$' + original, '']}}})
                    date = pipeline[1]['$addFields']['_sortDate']['$dateFromString']
                    self.assertEqual(date['dateString'], '$dateOfSubmission')
                    self.assertEqual(date['format'], '%m/%d/%Y')
                    self.assertEqual(date['onError']['$convert']['to'], 'date')
                    self.assertEqual(self.collection.aggregate.call_args.kwargs['collation'],
                                     {'locale': 'en', 'strength': 2})

    def test_default_and_invalid_sort(self):
        self.route()
        pipeline = self.collection.aggregate.call_args.args[0]
        self.assertEqual(pipeline[2]['$sort']['_sortDate'], -1)
        self.collection.aggregate.reset_mock()
        self.request.args = {'sort': 'unknown'}
        self.assertEqual(self.route()[1], 400)
        self.collection.aggregate.assert_not_called()

    def test_department_filter_applies_to_count_and_every_sorted_page(self):
        labels = {'amd': "apostolic men's department (amd)",
                  'lmd': 'ladies ministries department (lmd)',
                  'ymd': 'youth ministries department (ymd)'}
        for code, label in labels.items():
            for page in (1, 2):
                for order in ('a-z', 'z-a', 'newest', 'oldest'):
                    with self.subTest(department=code, page=page, order=order):
                        self.request.args = {'department': ' ' + code.upper() + ' ',
                                             'page': str(page), 'sort': order}
                        self.route()
                        pipeline = self.collection.aggregate.call_args.args[0]
                        query = pipeline[0]['$match']
                        self.assertEqual(query['$expr'], {'$in': [
                            {'$toLower': {'$trim': {'input': {'$ifNull': ['$department', '']}}}},
                            [code, label]]})
                        self.collection.count_documents.assert_called_with(query)
                        self.assertEqual(pipeline[3], {'$skip': (page - 1) * 10})

    def test_all_departments_does_not_restrict_query(self):
        for value in ('', 'all'):
            self.request.args = {'department': value}
            self.route()
            query = self.collection.aggregate.call_args.args[0][0]['$match']
            self.assertEqual(query, {'status': 'active'})


if __name__ == '__main__':
    unittest.main()
