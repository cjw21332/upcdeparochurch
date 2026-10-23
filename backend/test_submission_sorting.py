"""Exercise the production route without connecting to a real database."""
import ast
from pathlib import Path
from types import SimpleNamespace
import unittest
import re
from datetime import datetime, timezone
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
            're': re, 'datetime': datetime, 'timezone': timezone,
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

    def test_attendee_aliases_apply_before_pagination_and_combine_with_search(self):
        for field in ('attendeesStatus', 'guestStatus'):
            for label, matching, other in (
                    ('1st Time Guest', ('first-time', ' 1ST Time Guest '), 'Regular Attender'),
                    ('Regular Attender', ('regular', ' Regular Attender '), '1st Time Guest')):
                for page in (1, 2):
                    self.request.args = {field: label, 'page': str(page), 'search': 'a.*'}
                    self.route()
                    query = self.collection.aggregate.call_args.args[0][0]['$match']
                    self.collection.count_documents.assert_called_with(query)
                    branches = query['$and'][0]['$or']
                    for branch, key in ((branches[0], 'attendeesStatus'), (branches[1], 'guestStatus')):
                        pattern = branch[key]['$regex']
                        for value in matching:
                            self.assertRegex(value.lower(), pattern)
                        self.assertIsNone(re.search(pattern, other, re.I))
                    self.assertEqual(query['$or'][0]['name']['$regex'], r'a\.\*')

    def test_date_and_information_filters_apply_to_total_and_results(self):
        self.request.args = {'dateFrom': '2026-01-01', 'dateTo': '2026-10-23',
                             'infoRequested': 'Volunteer|Small Group', 'department': 'amd'}
        self.route()
        query = self.collection.aggregate.call_args.args[0][0]['$match']
        self.collection.count_documents.assert_called_with(query)
        self.assertEqual(query['infoRequested'], {'$in': ['Volunteer', 'Small Group']})
        self.assertIn('$expr', query)
        ranges = query['$and'][0]['$expr']['$and']
        self.assertEqual(ranges[0]['$gte'][1], datetime(2026, 1, 1, tzinfo=timezone.utc))
        self.assertEqual(ranges[1]['$lte'][1], datetime(2026, 10, 23, 23, 59, 59, 999999, tzinfo=timezone.utc))


if __name__ == '__main__':
    unittest.main()
